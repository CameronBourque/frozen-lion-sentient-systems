import { afterEach, expect, test, vi } from "vitest";
import { Logger } from "../src/log.js";
import { LOG_EVENTS, logEvent } from "../src/log-events.js";

afterEach(() => {
	vi.restoreAllMocks();
});

test("an event is logged at the level its table entry gives", () => {
	const logger = new Logger("debug");
	const log = vi.spyOn(logger, "log").mockImplementation(() => undefined);

	logEvent(logger, "turn_ended", "Player 3 ended turn 7", { player: 3, turn: 7 });
	logEvent(logger, "turn_forced", "Player 3's turn was ended with force", { player: 3, reason: "slow", limit: "turnMinutes" });
	logEvent(logger, "model_call", "claude-x: 10 input and 5 output tokens", { provider: "anthropic", id: "claude-x", inputTokens: 10, cacheReadTokens: 0, cacheWriteTokens: 0, outputTokens: 5 });

	expect(log.mock.calls.map(([level, event]) => [level, event])).toEqual([
		["info", "turn_ended"],
		["warn", "turn_forced"],
		["decisions", "model_call"],
	]);
});

test("an event below the logger's level is dropped", () => {
	const logger = new Logger("info");
	const write = vi.spyOn(console, "log").mockImplementation(() => undefined);

	logEvent(logger, "action", "move_unit: scout ahead", { tool: "move_unit", player: 3, reason: "scout ahead", args: {}, ok: true });
	logEvent(logger, "turn_ended", "Player 3 ended turn 7", { player: 3, turn: 7 });

	expect(write).toHaveBeenCalledOnce();
	expect(write).toHaveBeenCalledWith(expect.stringContaining("Player 3 ended turn 7"));
});

test("a record's fields parse with the schema they were written with", () => {
	const fields = { player: 3, reason: "stuck", limit: "actionsPerTurn", stopRun: true } as const;

	expect(LOG_EVENTS.turn_stopped.fields.parse(fields)).toEqual(fields);
	expect(LOG_EVENTS.turn_stopped.fields.safeParse({ player: 3, reason: "stuck", limit: "noSuchLimit" }).success).toBe(false);
});

test("the types catch a missing field and an unknown event", () => {
	const logger = new Logger("error");

	const log = vi.spyOn(logger, "log").mockImplementation(() => undefined);

	// @ts-expect-error turn_ended needs its turn.
	logEvent(logger, "turn_ended", "Player 3 ended a turn", { player: 3 });

	expect(log).toHaveBeenCalledOnce();
	expect(() => {
		// @ts-expect-error No event has this name.
		logEvent(logger, "turn_done", "Player 3 ended a turn", { player: 3, turn: 7 });
	}).toThrow(TypeError);
});
