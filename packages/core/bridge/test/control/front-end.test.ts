// Tests for control/front-end.ts: which front end drives the control layer
// for each terminal and set of options.

import { describe, expect, test } from "vitest";
import { frontEnd } from "../../src/control/front-end.js";

const CONSOLE = { mcp: false, endTurnOnly: false, window: false, plain: false, config: { connection: "" } } as const;
const TERMINAL = { input: true, output: true };
const NO_TERMINAL = { input: false, output: false };

// The front end for a launch that frontEnd allows.
function frontEndOf(terminal: typeof TERMINAL, started: Parameters<typeof frontEnd>[1]) {
	const chosen = frontEnd(terminal, started);

	if (!chosen.ok) {
		throw new Error(chosen.error);
	}

	return chosen.front;
}

describe("frontEnd", () => {
	test("reads keys and asks in a terminal, draws the full screen, and stays open between runs", () => {
		expect(frontEnd(TERMINAL, CONSOLE)).toEqual({ ok: true, front: { asks: true, keys: true, screen: "full", exitAfterStop: false, attachAtLaunch: true, connection: "agent" } });
	});

	test("with --end-turn-only, reads keys, draws the full screen, and stays open in a terminal, as the console does", () => {
		expect(frontEnd(TERMINAL, { ...CONSOLE, endTurnOnly: true })).toEqual(frontEnd(TERMINAL, CONSOLE));
	});

	test("prints lines with --plain, and still reads keys and asks", () => {
		expect(frontEnd(TERMINAL, { ...CONSOLE, plain: true })).toEqual({ ok: true, front: { ...frontEndOf(TERMINAL, CONSOLE), screen: "line" } });
	});

	test("prints lines when the output isn't a terminal, and still reads keys", () => {
		expect(frontEnd({ input: true, output: false }, CONSOLE)).toMatchObject({ ok: true, front: { keys: true, screen: "line" } });
	});

	test("with --end-turn-only and no terminal, asks nothing, reads no keys, prints lines, and exits after a stop", () => {
		expect(frontEnd(NO_TERMINAL, { ...CONSOLE, endTurnOnly: true })).toEqual({ ok: true, front: { asks: false, keys: false, screen: "line", exitAfterStop: true, attachAtLaunch: true, connection: "agent" } });
	});

	test.each([["no flag", CONSOLE], ["--mcp", { ...CONSOLE, mcp: true }]])("refuses a launch with no terminal, with %s", (_case, started) => {
		expect(frontEnd(NO_TERMINAL, started)).toEqual({ ok: false, error: "The bridge has no terminal, so nobody could stop a run. Start it in a terminal" });
	});

	test("asks but reads no keys, prints lines, and exits after a stop, with --mcp", () => {
		expect(frontEnd(TERMINAL, { ...CONSOLE, mcp: true })).toEqual({ ok: true, front: { asks: true, keys: false, screen: "line", exitAfterStop: true, attachAtLaunch: true, connection: "mcp" } });
	});

	test.each([TERMINAL, NO_TERMINAL])("waits for the window with --window, in a terminal or not (%o), also with --end-turn-only, on the Main menu with no connection saved", (terminal) => {
		expect(frontEnd(terminal, { ...CONSOLE, endTurnOnly: true, window: true })).toEqual({ ok: true, front: { asks: false, keys: false, screen: "line", exitAfterStop: false, attachAtLaunch: false, connection: "none" } });
	});

	test.each(["agent", "mcp"] as const)("opens the window on the saved connection, %s", (saved) => {
		expect(frontEnd(TERMINAL, { ...CONSOLE, window: true, config: { connection: saved } })).toMatchObject({ ok: true, front: { connection: saved } });
	});

	test("in the console, ignores the saved connection, since it has no Main menu to leave it", () => {
		expect(frontEnd(TERMINAL, { ...CONSOLE, config: { connection: "mcp" } })).toEqual(frontEnd(TERMINAL, CONSOLE));
	});
});
