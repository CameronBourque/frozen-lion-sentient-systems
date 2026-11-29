// Tests for evaluation/read-game.ts, against a fixture game in a temporary
// folder.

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

	const result = readGame(logFile);

	expect(result.ok).toBe(true);

	if (!result.ok) {
		return;
	}

	expect(result.game.player).toBe(3);
	expect(result.game.records.map(({ event }) => event)).toEqual(["action", "turn_ended"]);
	expect([...(result.game.metrics?.get(1)?.start?.keys() ?? [])]).toEqual([3, 4]);
	expect(result.game.warnings).toEqual([]);
});

test("passes on the warnings of both files", () => {
	fs.writeFileSync(logFile, lines("not json", LOG));
	fs.writeFileSync(metricsFile, lines("not json"));

	const result = readGame(logFile);

	expect(result.ok && result.game.warnings).toEqual([
		`Skipped line 1 of ${logFile}, because it isn't valid JSON`,
		`Skipped line 1 of ${metricsFile}, because it isn't valid JSON`,
	]);
});

test("warns and reads the log alone when the game has no metrics file", () => {
	fs.writeFileSync(logFile, LOG);

	const result = readGame(logFile);

	expect(result.ok).toBe(true);

	if (!result.ok) {
		return;
	}

	expect(result.game.metrics).toBeUndefined();
	expect(result.game.records).toHaveLength(2);
	expect(result.game.warnings).toEqual([expect.stringContaining(`Can't read the metrics file ${metricsFile}, so every measure is missing: `)]);
});

test("fails when the log file can't be read", () => {
	expect(readGame(logFile)).toEqual({ ok: false, error: expect.stringContaining(`Can't read the log file ${logFile}: `) as unknown });
});

test("fails when the log has no turn_ended record, because there is no agent", () => {
	fs.writeFileSync(logFile, lines(logLine("action", { tool: "end_turn", player: 3, reason: "Done", args: {}, ok: true })));

	expect(readGame(logFile)).toEqual({ ok: false, error: `The log file ${logFile} has no turn_ended record, so it has no agent to measure` });
});
