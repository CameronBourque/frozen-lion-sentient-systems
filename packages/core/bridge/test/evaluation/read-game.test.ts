// Tests: docs/design/evaluation/skill-measure/report.md

import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, expect, test } from "vitest";
import { readGame } from "../../src/evaluation/read-game.js";
import { lines, logLine, metricsLine } from "./game-lines.js";

let folder: string;
let logFile: string;
let metricsFile: string;

beforeEach(() => {
	folder = fs.mkdtempSync(path.join(os.tmpdir(), "evaluation-"));
	logFile = path.join(folder, "game.log");
	metricsFile = path.join(folder, "game.metrics.jsonl");
});

afterEach(() => {
	fs.rmSync(folder, { recursive: true, force: true, maxRetries: 3 });
});

const LOG = lines(
	logLine("action", { tool: "end_turn", player: 3, reason: "Done", args: {}, ok: true }),
	logLine("turn_ended", { player: 3, turn: 1 }),
);

test("reads the log and the metrics file next to it", () => {
	fs.writeFileSync(logFile, LOG);
	fs.writeFileSync(metricsFile, lines(metricsLine(1, 3, 12), metricsLine(1, 4, 15)));

	const result = readGame([logFile]);

	expect(result.ok).toBe(true);

	if (!result.ok) {
		return;
	}

	expect(result.game.agents.map(({ player }) => player)).toEqual([3]);
	expect(result.game.agents[0].records.map(({ event }) => event)).toEqual(["action", "turn_ended"]);
	expect([...(result.game.metrics?.get(1)?.start?.keys() ?? [])]).toEqual([3, 4]);
	expect(result.game.warnings).toEqual([]);
});

test("holds each agent's own records when two agents play at once", () => {
	const usage = { provider: "anthropic", id: "claude-x", inputTokens: 10, cacheReadTokens: 0, cacheWriteTokens: 0, outputTokens: 5 };
	const size = { turn: 1, stateBytes: 100, messageBytes: 200, sections: [] };

	fs.writeFileSync(logFile, lines(
		logLine("state_size", { player: 3, ...size }),
		logLine("state_size", { player: 4, ...size }),
		logLine("model_call", { player: 4, ...usage, id: "gpt-y" }),
		logLine("model_call", { player: 3, ...usage }),
		logLine("action", { tool: "end_turn", player: 4, reason: "Done", args: {}, ok: true }),
		logLine("turn_ended", { player: 3, turn: 1 }),
		logLine("turn_ended", { player: 4, turn: 1 }),
	));

	const result = readGame([logFile]);

	expect(result.ok && result.game.agents.map(({ player, records }) => ({ player, records }))).toEqual([
		{
			player: 3,
			records: [
				{ event: "state_size", player: 3, ...size },
				{ event: "model_call", player: 3, ...usage },
				{ event: "turn_ended", player: 3, turn: 1 },
			],
		},
		{
			player: 4,
			records: [
				{ event: "state_size", player: 4, ...size },
				{ event: "model_call", player: 4, ...usage, id: "gpt-y" },
				{ event: "action", tool: "end_turn", player: 4, reason: "Done", args: {}, ok: true },
				{ event: "turn_ended", player: 4, turn: 1 },
			],
		},
	]);
});

test("keeps the records that name no player, as a model call in an older log", () => {
	fs.writeFileSync(logFile, lines(
		logLine("model_call", { provider: "anthropic", id: "claude-x", inputTokens: 10, cacheReadTokens: 0, cacheWriteTokens: 0, outputTokens: 5 }),
		logLine("metrics_failed", { turn: 1, reason: "no log file" }),
		logLine("turn_ended", { player: 3, turn: 1 }),
	));

	const result = readGame([logFile]);

	expect(result.ok && result.game.agents[0].records.map(({ event }) => event)).toEqual(["model_call", "metrics_failed", "turn_ended"]);
});

test("passes on the warnings of both files", () => {
	fs.writeFileSync(logFile, lines("not json", LOG));
	fs.writeFileSync(metricsFile, lines("not json"));

	const result = readGame([logFile]);

	expect(result.ok && result.game.warnings).toEqual([
		`Skipped line 1 of ${logFile}, because it isn't valid JSON`,
		`Skipped line 1 of ${metricsFile}, because it isn't valid JSON`,
	]);
});

test("warns and reads the log alone when the game has no metrics file", () => {
	fs.writeFileSync(logFile, LOG);

	const result = readGame([logFile]);

	expect(result.ok).toBe(true);

	if (!result.ok) {
		return;
	}

	expect(result.game.metrics).toBeUndefined();
	expect(result.game.agents[0].records).toHaveLength(2);
	expect(result.game.warnings).toEqual([
		expect.stringContaining(`Can't read the metrics file ${metricsFile}: `),
		"The game has no metrics file, so every measure is missing",
	]);
});

test("fails when the log file can't be read", () => {
	expect(readGame([logFile])).toEqual({ ok: false, error: expect.stringContaining(`Can't read the log file ${logFile}: `) as unknown });
});

test("fails when the log has no turn_ended record, because there is no agent", () => {
	fs.writeFileSync(logFile, lines(logLine("action", { tool: "end_turn", player: 3, reason: "Done", args: {}, ok: true })));

	expect(readGame([logFile])).toEqual({ ok: false, error: `No turn_ended record in ${logFile}, so there is no agent to measure` });
});

// The later run's file is named first, so they must join by time.
const LATER = "2026-11-28T13:00:00.000Z";
const EARLIER = "2026-11-28T12:00:00.000Z";

test("joins a game's files in the order they started, and a replayed turn keeps its last write", () => {
	const laterLog = path.join(folder, "a.log");
	const earlierLog = path.join(folder, "b.log");

	fs.writeFileSync(earlierLog, lines(
		logLine("turn_ended", { player: 3, turn: 1 }, EARLIER),
		logLine("action", { tool: "end_turn", player: 3, reason: "First try", args: {}, ok: true }, EARLIER),
	));
	fs.writeFileSync(path.join(folder, "b.metrics.jsonl"), lines(metricsLine(1, 3, 10, { time: EARLIER }), metricsLine(2, 3, 11, { time: EARLIER })));
	fs.writeFileSync(laterLog, lines(
		logLine("action", { tool: "end_turn", player: 3, reason: "Replay", args: {}, ok: true }, LATER),
		logLine("turn_ended", { player: 3, turn: 2 }, LATER),
	));
	fs.writeFileSync(path.join(folder, "a.metrics.jsonl"), lines(metricsLine(2, 3, 20, { time: LATER })));

	const result = readGame([laterLog, earlierLog]);

	expect(result.ok).toBe(true);

	if (!result.ok) {
		return;
	}

	expect(result.game.agents[0].records.map((record) => record.event === "action" ? record.reason : record.event)).toEqual(["turn_ended", "First try", "Replay", "turn_ended"]);
	expect(result.game.metrics?.get(1)?.start?.get(3)?.score).toBe(10);
	expect(result.game.metrics?.get(2)?.start?.get(3)?.score).toBe(20);
	expect(result.game.warnings).toEqual([]);
	expect(result.logs).toEqual([
		{ file: earlierLog, start: EARLIER, firstTurn: 1, lastTurn: 1 },
		{ file: laterLog, start: LATER, firstTurn: 2, lastTurn: 2 },
	]);
});

test("reads the files that have metrics when another has none", () => {
	const otherLog = path.join(folder, "other.log");

	fs.writeFileSync(logFile, lines(logLine("turn_ended", { player: 3, turn: 1 }, EARLIER)));
	fs.writeFileSync(metricsFile, lines(metricsLine(1, 3, 12)));
	fs.writeFileSync(otherLog, lines("not json", logLine("turn_ended", { player: 3, turn: 2 }, LATER)));

	const result = readGame([logFile, otherLog]);

	expect(result.ok).toBe(true);

	if (!result.ok) {
		return;
	}

	expect(result.game.metrics?.get(1)?.start?.get(3)?.score).toBe(12);
	expect(result.game.warnings).toEqual([
		`Skipped line 1 of ${otherLog}, because it isn't valid JSON`,
		expect.stringContaining(`Can't read the metrics file ${path.join(folder, "other.metrics.jsonl")}: `),
	]);
});

test("reads every .log file in a named folder", () => {
	const game = path.join(folder, "game");

	fs.mkdirSync(game);
	fs.writeFileSync(path.join(game, "1.log"), lines(logLine("turn_ended", { player: 3, turn: 1 }, EARLIER)));
	fs.writeFileSync(path.join(game, "2.log"), lines(logLine("turn_ended", { player: 3, turn: 2 }, LATER)));
	fs.writeFileSync(path.join(game, "1.metrics.jsonl"), lines(metricsLine(1, 3, 12)));

	const result = readGame([game]);

	expect(result.ok && result.logs.map(({ file }) => path.basename(file))).toEqual(["1.log", "2.log"]);
});

test("fails when a named folder has no .log files", () => {
	expect(readGame([folder])).toEqual({ ok: false, error: `The folder ${folder} has no .log files` });
});

test("puts a file with no timed record last, with no start or turns", () => {
	const emptyLog = path.join(folder, "empty.log");

	fs.writeFileSync(emptyLog, "");
	fs.writeFileSync(logFile, LOG);

	const result = readGame([emptyLog, logFile]);

	expect(result.ok && result.logs[1]).toEqual({ file: emptyLog, start: null, firstTurn: null, lastTurn: null });
});
