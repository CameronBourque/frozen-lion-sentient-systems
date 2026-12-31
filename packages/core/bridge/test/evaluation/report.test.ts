// Tests: docs/design/evaluation/skill-measure/report.md

import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import type { GameRecord } from "../../src/evaluation/game-data.js";
import { type Report, writeReport } from "../../src/evaluation/report.js";
import type { LogEventName } from "../../src/log-events.js";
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

// The agent, player 3, has score, and the other player 60.
function start(turn: number, score: number): string[] {
	return [metricsLine(turn, 3, score), metricsLine(turn, 0, 60)];
}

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

	function writeGame(records: GameRecord[], metrics: string[] = [], extra: string[] = []): void {
		const logged = records.map(({ event, ...fields }) => logLine(event as LogEventName, fields as never));

		fs.writeFileSync(logFile, lines(...logged, ...extra));

		if (metrics.length > 0) {
			fs.writeFileSync(path.join(folder, "game.metrics.jsonl"), lines(...metrics));
		}
	}

	function report(paths = [logFile]): { json: Report; markdown: string } {
		const result = writeReport(paths);

		expect(result.ok).toBe(true);

		return {
			json: JSON.parse(fs.readFileSync(path.join(folder, "game.evaluation.json"), "utf8")) as Report,
			markdown: fs.readFileSync(path.join(folder, "game.evaluation.md"), "utf8"),
		};
	}

	test("writes the JSON and the Markdown next to the log file, named after it", () => {
		writeGame([ended(1)], [metricsLine(1, 3, 12), metricsLine(1, 4, 24)]);

		expect(writeReport([logFile])).toEqual({ ok: true, files: [path.join(folder, "game.evaluation.json"), path.join(folder, "game.evaluation.md")], warnings: [] });
		expect(JSON.parse(fs.readFileSync(path.join(folder, "game.evaluation.json"), "utf8"))).toMatchObject({ game: "game.log", lastTurn: 1, agents: [{ player: 3, snapshots: [{ turn: 1, measures: { scoreRatio: 0.5 } }] }] });
		expect(fs.readFileSync(path.join(folder, "game.evaluation.md"), "utf8")).toMatch(/^# Evaluation of game\.log\n/);
	});

	test("names the checkpoint it ends at, and gives one that you name files of its own", () => {
		writeGame([{ event: "checkpoint", id: "a1", before: [] }, ended(1), { event: "checkpoint", id: "a2", before: ["a1"] }, ended(2)], [
			metricsLine(1, 3, 12, { checkpoint: "a1" }),
			metricsLine(2, 3, 14, { checkpoint: "a2" }),
		]);

		expect(report().json).toMatchObject({ checkpoint: "a2", lastTurn: 2 });
		expect(report().markdown).toContain("- Checkpoint: a2\n");
		expect(writeReport([logFile], "a1")).toMatchObject({ files: [path.join(folder, "game.a1.evaluation.json"), path.join(folder, "game.a1.evaluation.md")] });
		expect(JSON.parse(fs.readFileSync(path.join(folder, "game.a1.evaluation.json"), "utf8"))).toMatchObject({ checkpoint: "a1", lastTurn: 1 });
		expect(report().json.checkpoint).toBe("a2");
	});

	test("gives the game, the player, the models, the last turn, the warnings, and each snapshot with its window", () => {
		writeGame(turns(12, (turn) => [call(turn <= 6 ? "claude-x" : "claude-y", 0.5)]), [...start(10, 30), ...start(12, 40)], ["not JSON"]);

		const { json } = report();

		expect(json).toMatchObject({ game: "game.log", lastTurn: 12, agents: [{ player: 3, models: ["claude-x", "claude-y"] }] });
		expect(json.warnings).toEqual([expect.stringContaining("game.log") as unknown]);
		expect(json.agents[0].snapshots.map(({ turn, measures, reliability }) => [turn, measures.scoreRatio, reliability.turnsEnded])).toEqual([[10, 0.5, 10], [12, 40 / 60, 2]]);
		expect(json.agents[0].reliability.turnsEnded).toBe(12);
	});

	test("shows every 50th turn and the last turn, with the ratios rounded and a missing number marked", () => {
		writeGame(turns(120, () => [call("claude-x", 0.0126)]), start(50, 40));

		const { markdown } = report();

		expect(markdown).toContain("# Evaluation of game.log\n\n- Player: 3\n- Models: claude-x\n- Last turn: 120\n");
		expect(markdown.split("## Reliability")[0].split("\n").filter((line) => /^\| \d+ \|/.test(line)).map((line) => line.split(" | ")[0])).toEqual(["| 50", "| 100", "| 120"]);
		expect(markdown).toContain("| 50 | 2 | 0.67 | 1.00 | 1.00 | 1.00 | 3 | 1.00 | 14 | 1.00 |");
		expect(markdown).toContain("| 120 | missing | missing |");
		expect(markdown).toContain("| Cost per turn | $0.013 |");
		expect(markdown).toContain("| anthropic claude-x | 120 | 120 | 1000 | 100 | $0.013 |");
	});

	test("gives the reliability numbers, with the forced turns by limit and a missing cost", () => {
		writeGame([
			{ event: "action", tool: "move_unit", player: 3, reason: "Scout", args: {}, ok: false },
			{ event: "action", tool: "end_turn", player: 3, reason: "Done", args: {}, ok: true },
			{ event: "turn_forced", player: 3, reason: "Slow", limit: "turnMinutes" },
			call("gpt-x"),
			ended(1),
		]);

		const { markdown } = report();

		expect(markdown).toContain("| Failed action rate | 50.0% |");
		expect(markdown).toContain("| Forced turns | 1 (turnMinutes 1) |");
		expect(markdown).toContain("| Input tokens per turn | 1000 |");
		expect(markdown).toContain("| Cost per turn | missing |");
		expect(markdown).toContain("| anthropic gpt-x | 1 | 1 | 1000 | 100 | missing |");
	});

	test("gives each model's tokens per byte, and the state's size at each shown turn with its largest sections", () => {
		const sections = ["tiles", "player", "victories", "religion"].map((name, index) => ({ name, bytes: 400 - index * 100 }));
		const state = (turn: number): GameRecord => ({ event: "state_size", player: 3, turn, stateBytes: 1000, messageBytes: 1000 * turn, sections });
		// 1200 tokens and 0.3 tokens per byte of the turn message.
		const read = (turn: number): GameRecord => ({ event: "model_call", mode: "api-key", provider: "anthropic", id: "claude-x", inputTokens: 1200 + 300 * turn, cacheReadTokens: 0, cacheWriteTokens: 0, outputTokens: 100 });

		writeGame(turns(50, (turn) => [state(turn), read(turn)]));

		const { json, markdown } = report();

		expect(json.agents[0].tokenFits).toMatchObject([{ id: "claude-x", points: 50, fixedTokens: expect.closeTo(1200) as unknown, tokensPerByte: expect.closeTo(0.3) as unknown }]);
		expect(json.agents[0].snapshots[0].state).toMatchObject({ bytes: 1000, tokens: expect.closeTo(300) as unknown });
		expect(markdown).toContain("| Model | Run mode | Turn messages | Fixed tokens | Tokens per byte |\n| --- | --- | --- | --- | --- |\n| anthropic claude-x | API key | 50 | 1200 | 0.300 |");
		expect(markdown).toContain("| 50 | 1000 | 300 | tiles 400, player 300, victories 200 |");
	});

	test("names the run mode unknown for a log from before model calls logged it", () => {
		const state = (turn: number): GameRecord => ({ event: "state_size", player: 3, turn, stateBytes: 1000, messageBytes: 1000 * turn, sections: [] });

		writeGame(turns(2, (turn) => [state(turn), call("claude-x")]));

		expect(report().markdown).toContain("| anthropic claude-x | unknown | 2 | 1000 | 0.000 |");
	});

	test("says so when there are no models", () => {
		writeGame([ended(1)]);

		const { markdown } = report();

		expect(markdown).toContain("- Models: none\n- Last turn: 1\n");
		expect(markdown).toContain("| Forced turns | 0 |");
		expect(markdown).toContain("No model calls.");
		expect(markdown).toContain("No turn message was read by a model call.");
		expect(markdown).toContain("| 1 | missing | missing | missing |");
	});

	test("writes a report with a warning when there is no metrics file", () => {
		writeGame([ended(1)]);

		const result = writeReport([logFile]);

		expect(result.ok).toBe(true);
		expect(result.ok && result.warnings).toContain("The game has no metrics file, so every measure is missing");
	});

	test("joins a game's log files, names it after the first, and lists each file", () => {
		const resumed = path.join(folder, "resumed");
		const laterLog = path.join(resumed, "after.log");

		fs.mkdirSync(resumed);
		fs.writeFileSync(laterLog, lines(logLine("turn_ended", { player: 3, turn: 2 }, "2026-11-29T12:00:00.000Z"), logLine("turn_ended", { player: 3, turn: 3 }, "2026-11-29T12:00:00.000Z")));
		writeGame([ended(1)]);

		expect(writeReport([laterLog, logFile])).toMatchObject({ ok: true, files: [path.join(folder, "game.evaluation.json"), path.join(folder, "game.evaluation.md")] });

		const { json, markdown } = report([laterLog, logFile]);

		expect(json).toMatchObject({ game: "game.log", lastTurn: 3, agents: [{ reliability: { turnsEnded: 3 } }] });
		expect(json.logs).toEqual([
			{ file: "game.log", start: new Date(0).toISOString(), firstTurn: 1, lastTurn: 1 },
			{ file: path.join("resumed", "after.log"), start: "2026-11-29T12:00:00.000Z", firstTurn: 2, lastTurn: 3 },
		]);
		expect(markdown).toContain(`| File | Started | Turns |
| --- | --- | --- |
| game.log | 1970-01-01T00:00:00.000Z | 1 to 1 |
| ${path.join("resumed", "after.log")} | 2026-11-29T12:00:00.000Z | 2 to 3 |
`);
	});

	test("measures each agent of a game, with a section for each in the Markdown", () => {
		const usage = { provider: "anthropic", inputTokens: 1000, cacheReadTokens: 0, cacheWriteTokens: 0, outputTokens: 100 };

		writeGame([
			{ event: "model_call", player: 4, id: "gpt-y", ...usage },
			{ event: "model_call", player: 3, id: "claude-x", ...usage },
			{ event: "turn_ended", player: 4, turn: 1 },
			{ event: "model_call", player: 3, id: "claude-x", ...usage },
			ended(1),
		], [metricsLine(1, 3, 12), metricsLine(1, 4, 24)]);

		const { json, markdown } = report();

		expect(json.agents.map(({ player, models, snapshots, reliability }) => [player, models, snapshots[0].measures.scoreRank, reliability.models[0].calls])).toEqual([[3, ["claude-x"], 2, 2], [4, ["gpt-y"], 1, 1]]);
		expect(json.warnings).toEqual([]);
		expect(markdown).toContain("# Evaluation of game.log\n\n- Last turn: 1\n\n## Agents\n");
		expect(markdown).toContain("## Player 3\n\n- Models: claude-x\n\n### Measures\n");
		expect(markdown.split("\n").filter((line) => line.startsWith("#")).slice(1)).toEqual([
			"## Agents",
			...["3", "4"].flatMap((player) => [`## Player ${player}`, "### Measures", "### Reliability", "### Models", "### State size"]),
			"## Log files",
		]);
	});

	test("compares the agents in a table, with the last score rank that a defeated agent had", () => {
		const usage = { provider: "anthropic", id: "claude-x", inputTokens: 1000, cacheReadTokens: 0, cacheWriteTokens: 0, outputTokens: 100 };

		// Player 3 is defeated by turn 20, and player 5 has no metrics lines.
		writeGame([
			{ event: "model_call", player: 3, ...usage, cost: 0.5 },
			{ event: "action", tool: "move_unit", player: 3, reason: "Scout", args: {}, ok: false },
			{ event: "action", tool: "end_turn", player: 3, reason: "Done", args: {}, ok: true },
			ended(10),
			{ event: "turn_forced", player: 4, reason: "Slow", limit: "turnMinutes" },
			{ event: "turn_ended", player: 4, turn: 20 },
			{ event: "turn_ended", player: 5, turn: 20 },
		], [metricsLine(10, 3, 12), metricsLine(10, 4, 24), metricsLine(20, 4, 30), metricsLine(20, 0, 40)]);

		expect(report().markdown).toContain(`## Agents

| Player | Last score rank | Failed action rate | Forced turns | Input tokens per turn | Output tokens per turn | Cost per turn |
| --- | --- | --- | --- | --- | --- | --- |
| 3 | 2 (turn 10) | 50.0% | 0 | 1000 | 100 | $0.500 |
| 4 | 2 (turn 20) | missing | 1 (turnMinutes 1) | missing | missing | missing |
| 5 | missing | missing | 0 | missing | missing | missing |

## Player 3
`);
	});

	test("marks a log file with no start or turns", () => {
		writeGame([ended(1)]);
		fs.writeFileSync(path.join(folder, "empty.log"), "");

		expect(report([logFile, path.join(folder, "empty.log")]).markdown).toContain("| empty.log | missing | none |");
	});

	test("writes nothing for a log with no agent", () => {
		fs.writeFileSync(logFile, "");

		expect(writeReport([logFile])).toEqual({ ok: false, error: `No turn_ended record in ${logFile}, so there is no agent to measure` });
		expect(fs.existsSync(path.join(folder, "game.evaluation.json"))).toBe(false);
	});

	test("fails when the report can't be written", () => {
		writeGame([ended(1)]);
		// A folder in the file's place can't be written to.
		fs.mkdirSync(path.join(folder, "game.evaluation.json"));

		const result = writeReport([logFile]);

		expect(result.ok).toBe(false);
		expect(!result.ok && result.error).toContain("Can't write the report: ");
	});
});
