// Tests for evaluation/report.ts, with games built in code and a temporary
// folder for the files.

import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import type { GameRecord, MetricsTurn } from "../../src/evaluation/game-data.js";
import type { GameData } from "../../src/evaluation/read-game.js";
import { buildReport, reportFilePaths, reportMarkdown, writeReport } from "../../src/evaluation/report.js";
import type { MetricsLine } from "../../src/metrics/metrics-file.js";
import { playerMetrics } from "../metrics/player-metrics.js";
import { lines, logLine, metricsLine } from "./game-lines.js";

function ended(turn: number): GameRecord {
	return { event: "turn_ended", player: 3, turn };
}

function call(id: string, cost?: number): GameRecord {
	return { event: "model_call", provider: "anthropic", id, inputTokens: 1000, cacheReadTokens: 0, cacheWriteTokens: 0, outputTokens: 100, ...(cost === undefined ? {} : { cost }) };
}

function turns(last: number, perTurn: (turn: number) => GameRecord[] = () => []): GameRecord[] {
	return Array.from({ length: last }, (_, index) => [...perTurn(index + 1), ended(index + 1)]).flat();
}

// A start write where the agent, player 3, has score and the other player 60.
function start(turn: number, score: number): MetricsTurn {
	const line = (player: number, playerScore: number): MetricsLine => ({ turn, point: "start", time: "2026-11-28T12:00:00.000Z", ...playerMetrics(player, playerScore) });

	return { start: new Map([[3, line(3, score)], [0, line(0, 60)]]) };
}

describe("buildReport", () => {
	test("gives the game, the player, the models, the last turn, and each snapshot with its window", () => {
		const game: GameData = {
			player: 3,
			records: turns(12, (turn) => [call(turn <= 6 ? "claude-x" : "claude-y", 0.5)]),
			metrics: new Map([[10, start(10, 30)], [12, start(12, 40)]]),
			warnings: ["Skipped line 4 of game.log, because it isn't valid JSON"],
		};
		const report = buildReport(game, path.join("logs", "game.log"));

		expect(report).toMatchObject({ game: "game.log", player: 3, models: ["claude-x", "claude-y"], lastTurn: 12, warnings: game.warnings });
		expect(report.snapshots.map(({ turn, measures, reliability }) => [turn, measures.scoreRatio, reliability.turnsEnded])).toEqual([[10, 0.5, 10], [12, 40 / 60, 2]]);
		expect(report.reliability.turnsEnded).toBe(12);
	});

	test("has no last turn in a game with no turns", () => {
		const report = buildReport({ player: 3, records: [], warnings: [] }, "game.log");

		expect(report).toMatchObject({ lastTurn: null, snapshots: [] });
	});
});

describe("reportMarkdown", () => {
	test("shows every 50th turn and the last turn, with the ratios rounded and a missing number marked", () => {
		const game: GameData = { player: 3, records: turns(120, () => [call("claude-x", 0.0126)]), metrics: new Map([[50, start(50, 40)]]), warnings: [] };
		const markdown = reportMarkdown(buildReport(game, "game.log"));

		expect(markdown).toContain("# Evaluation of game.log\n\n- Player: 3\n- Models: claude-x\n- Last turn: 120\n");
		expect(markdown.split("\n").filter((line) => /^\| \d+ \|/.test(line)).map((line) => line.split(" | ")[0])).toEqual(["| 50", "| 100", "| 120"]);
		expect(markdown).toContain("| 50 | 2 | 0.67 | 1.00 | 1.00 | 1.00 | 3 | 1.00 | 14 | 1.00 |");
		expect(markdown).toContain("| 120 | missing | missing |");
		expect(markdown).toContain("| Cost per turn | $0.013 |");
		expect(markdown).toContain("| anthropic claude-x | 120 | 120 | 1000 | 100 | $0.013 |");
	});

	test("gives the reliability numbers, with the forced turns by limit and a missing cost", () => {
		const records: GameRecord[] = [
			{ event: "action", tool: "move_unit", player: 3, reason: "Scout", args: {}, ok: false },
			{ event: "action", tool: "end_turn", player: 3, reason: "Done", args: {}, ok: true },
			{ event: "turn_forced", player: 3, reason: "Slow", limit: "turnMinutes" },
			call("gpt-x"),
			ended(1),
		];
		const markdown = reportMarkdown(buildReport({ player: 3, records, warnings: [] }, "game.log"));

		expect(markdown).toContain("| Failed action rate | 50.0% |");
		expect(markdown).toContain("| Forced turns | 1 (turnMinutes 1) |");
		expect(markdown).toContain("| Input tokens per turn | 1000 |");
		expect(markdown).toContain("| Cost per turn | missing |");
		expect(markdown).toContain("| anthropic gpt-x | 1 | 1 | 1000 | 100 | missing |");
	});

	test("says so when there are no models or turns", () => {
		const markdown = reportMarkdown(buildReport({ player: 3, records: [], warnings: [] }, "game.log"));

		expect(markdown).toContain("- Models: none\n- Last turn: none\n");
		expect(markdown).toContain("| Forced turns | 0 |");
		expect(markdown).toContain("No model calls.");
	});
});

describe("reportFilePaths", () => {
	test("shares the log file's name", () => {
		expect(reportFilePaths(path.join("logs", "2026-11-28.log"))).toEqual({
			json: path.join("logs", "2026-11-28.evaluation.json"),
			markdown: path.join("logs", "2026-11-28.evaluation.md"),
		});
	});
});

describe("writeReport", () => {
	let folder: string;
	let logFile: string;

	beforeEach(() => {
		folder = fs.mkdtempSync(path.join(os.tmpdir(), "report-"));
		logFile = path.join(folder, "game.log");
	});

	afterEach(() => {
		fs.rmSync(folder, { recursive: true, force: true, maxRetries: 3 });
	});

	test("writes the JSON and the Markdown next to the log file", () => {
		fs.writeFileSync(logFile, lines(logLine("turn_ended", { player: 3, turn: 1 })));
		fs.writeFileSync(path.join(folder, "game.metrics.jsonl"), lines(metricsLine(1, 3, 12), metricsLine(1, 4, 24)));

		const { json, markdown } = reportFilePaths(logFile);

		expect(writeReport(logFile)).toEqual({ ok: true, files: [json, markdown], warnings: [] });
		expect(JSON.parse(fs.readFileSync(json, "utf8"))).toMatchObject({ game: "game.log", player: 3, lastTurn: 1, snapshots: [{ turn: 1, measures: { scoreRatio: 0.5 } }] });
		expect(fs.readFileSync(markdown, "utf8")).toMatch(/^# Evaluation of game\.log\n/);
	});

	test("writes a report with a warning when there is no metrics file", () => {
		fs.writeFileSync(logFile, lines(logLine("turn_ended", { player: 3, turn: 1 })));

		const result = writeReport(logFile);

		expect(result.ok).toBe(true);
		expect(result.ok && result.warnings[0]).toContain("so every measure is missing");
	});

	test("writes nothing for a log with no agent", () => {
		fs.writeFileSync(logFile, "");

		expect(writeReport(logFile)).toEqual({ ok: false, error: `The log file ${logFile} has no turn_ended record, so it has no agent to measure` });
		expect(fs.existsSync(reportFilePaths(logFile).json)).toBe(false);
	});

	test("fails when the report can't be written", () => {
		fs.writeFileSync(logFile, lines(logLine("turn_ended", { player: 3, turn: 1 })));
		// A folder in the file's place can't be written to.
		fs.mkdirSync(reportFilePaths(logFile).json);

		const result = writeReport(logFile);

		expect(result.ok).toBe(false);
		expect(!result.ok && result.error).toContain("Can't write the report: ");
	});
});
