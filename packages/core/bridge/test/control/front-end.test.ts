// Tests for control/front-end.ts: which front end drives the control layer
// for each terminal and set of options.

import { describe, expect, test } from "vitest";
import { frontEnd } from "../../src/control/front-end.js";

const CONSOLE = { mcp: false, endTurnOnly: false, window: false, config: { connection: "" } } as const;

describe("frontEnd", () => {
	test("reads keys and asks in a terminal, and stays open between runs", () => {
		expect(frontEnd(true, CONSOLE)).toEqual({ ok: true, front: { asks: true, keys: true, exitAfterStop: false, attachAtLaunch: true, connection: "agent" } });
	});

	test("with --end-turn-only, reads keys and stays open in a terminal, as the console does", () => {
		expect(frontEnd(true, { ...CONSOLE, endTurnOnly: true })).toEqual(frontEnd(true, CONSOLE));
	});

	test("with --end-turn-only and no terminal, asks nothing, reads no keys, and exits after a stop", () => {
		expect(frontEnd(false, { ...CONSOLE, endTurnOnly: true })).toEqual({ ok: true, front: { asks: false, keys: false, exitAfterStop: true, attachAtLaunch: true, connection: "agent" } });
	});

	test.each([["no flag", CONSOLE], ["--mcp", { ...CONSOLE, mcp: true }]])("refuses a launch with no terminal, with %s", (_case, started) => {
		expect(frontEnd(false, started)).toEqual({ ok: false, error: "The bridge has no terminal, so nobody could stop a run. Start it in a terminal" });
	});

	test("asks but reads no keys, and exits after a stop, with --mcp", () => {
		expect(frontEnd(true, { ...CONSOLE, mcp: true })).toEqual({ ok: true, front: { asks: true, keys: false, exitAfterStop: true, attachAtLaunch: true, connection: "mcp" } });
	});

	test.each([true, false])("waits for the window with --window, in a terminal or not (%s), also with --end-turn-only, on the Main menu with no connection saved", (terminal) => {
		expect(frontEnd(terminal, { ...CONSOLE, endTurnOnly: true, window: true })).toEqual({ ok: true, front: { asks: false, keys: false, exitAfterStop: false, attachAtLaunch: false, connection: "none" } });
	});

	test.each(["agent", "mcp"] as const)("opens the window on the saved connection, %s", (saved) => {
		expect(frontEnd(true, { ...CONSOLE, window: true, config: { connection: saved } })).toMatchObject({ ok: true, front: { connection: saved } });
	});

	test("in the console, ignores the saved connection, since it has no Main menu to leave it", () => {
		expect(frontEnd(true, { ...CONSOLE, config: { connection: "mcp" } })).toEqual(frontEnd(true, CONSOLE));
	});
});
