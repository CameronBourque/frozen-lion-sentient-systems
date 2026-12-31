import { describe, expect, test } from "vitest";
import { gameAgents, type MetricsWritten, parseLog, parseMetrics } from "../../src/evaluation/game-data.js";
import { lines, logLine, metricsLine } from "./game-lines.js";

describe("parseLog", () => {
	test("keeps the table's events in log order, with their fields, and drops the rest", () => {
		const text = lines(
			JSON.stringify({ time: new Date(0).toISOString(), level: "info", event: "connected", msg: "Connected" }),
			logLine("model_call", { provider: "anthropic", id: "claude-x", inputTokens: 10, cacheReadTokens: 0, cacheWriteTokens: 0, outputTokens: 5, cost: 0.01 }),
			logLine("action", { tool: "move_unit", player: 3, reason: "Scout ahead", args: { x: 1, y: 2 }, ok: false, failure: "Blocked" }),
			logLine("turn_ended", { player: 3, turn: 1 }),
		);

		expect(parseLog(text, "game.log")).toEqual({
			value: [
				{ event: "model_call", provider: "anthropic", id: "claude-x", inputTokens: 10, cacheReadTokens: 0, cacheWriteTokens: 0, outputTokens: 5, cost: 0.01 },
				{ event: "action", tool: "move_unit", player: 3, reason: "Scout ahead", args: { x: 1, y: 2 }, ok: false, failure: "Blocked" },
				{ event: "turn_ended", player: 3, turn: 1 },
			],
			warnings: [],
		});
	});

	test("skips a line that isn't JSON and a record that doesn't match its schema, and keeps the good lines", () => {
		const text = lines(
			logLine("turn_ended", { player: 3, turn: 1 }),
			`{"event":"turn_ended","player":3,"tu`,
			JSON.stringify({ event: "turn_ended", player: 3 }),
			logLine("turn_ended", { player: 3, turn: 2 }),
		);

		expect(parseLog(text, "game.log")).toEqual({
			value: [{ event: "turn_ended", player: 3, turn: 1 }, { event: "turn_ended", player: 3, turn: 2 }],
			warnings: [
				"Skipped line 2 of game.log, because it isn't valid JSON",
				"Skipped line 3 of game.log, because its turn_ended record doesn't match the schema",
			],
		});
	});

	test("drops JSON that isn't a record, and an event named after an object key", () => {
		const text = lines("42", "null", JSON.stringify({ event: "toString" }), "", "  ");

		expect(parseLog(text, "game.log")).toEqual({ value: [], warnings: [] });
	});

	test("reads a file with Windows line ends", () => {
		const text = `${logLine("turn_ended", { player: 3, turn: 1 })}\r\n`;

		expect(parseLog(text, "game.log").value).toEqual([{ event: "turn_ended", player: 3, turn: 1 }]);
	});
});

describe("parseMetrics", () => {
	const REPLAY = "2026-11-28T13:00:00.000Z";

	function scores(writes: MetricsWritten[]): unknown[] {
		return writes.map(({ turn, point, players }) => [turn, point, [...players].map(([player, { score }]) => [player, score])]);
	}

	test("keeps every player of a write together, in the order of the writes", () => {
		const text = lines(
			metricsLine(10, 0, 40),
			metricsLine(10, 1, 55),
			metricsLine(20, 0, 70),
		);
		const { value: writes, warnings } = parseMetrics(text, "game.metrics.jsonl");

		expect(warnings).toEqual([]);
		expect(scores(writes)).toEqual([[10, "start", [[0, 40], [1, 55]]], [20, "start", [[0, 70]]]]);
	});

	test("keeps two writes of one turn apart by their time", () => {
		const text = lines(
			metricsLine(10, 0, 40),
			metricsLine(10, 1, 55),
			metricsLine(10, 0, 42, { time: REPLAY }),
		);

		expect(scores(parseMetrics(text, "game.metrics.jsonl").value)).toEqual([[10, "start", [[0, 40], [1, 55]]], [10, "start", [[0, 42]]]]);
	});

	test("keeps a turn's start and final writes apart", () => {
		const text = lines(
			metricsLine(10, 0, 40),
			metricsLine(10, 0, 45, { point: "final" }),
		);

		expect(scores(parseMetrics(text, "game.metrics.jsonl").value)).toEqual([[10, "start", [[0, 40]]], [10, "final", [[0, 45]]]]);
	});

	test("skips a line that doesn't match the schema, and keeps the good lines", () => {
		const text = lines(
			metricsLine(10, 0, 40),
			JSON.stringify({ turn: 10, player: 1, score: 55 }),
			"not json",
		);
		const { value: writes, warnings } = parseMetrics(text, "game.metrics.jsonl");

		expect(scores(writes)).toEqual([[10, "start", [[0, 40]]]]);
		expect(warnings).toEqual([
			"Skipped line 2 of game.metrics.jsonl, because it doesn't match the metrics line schema",
			"Skipped line 3 of game.metrics.jsonl, because it isn't valid JSON",
		]);
	});
});

describe("gameAgents", () => {
	test("is each player with a turn_ended record, by player ID", () => {
		const { value: records } = parseLog(lines(
			logLine("turn_forced", { player: 5, reason: "Slow", limit: "turnMinutes" }),
			logLine("turn_ended", { player: 3, turn: 1 }),
			logLine("turn_ended", { player: 1, turn: 1 }),
			logLine("turn_ended", { player: 3, turn: 2 }),
		), "game.log");

		expect(gameAgents(records, records).map(({ player }) => player)).toEqual([1, 3]);
	});

	test("is empty with no turn_ended record", () => {
		expect(gameAgents([], [])).toEqual([]);
	});
});
