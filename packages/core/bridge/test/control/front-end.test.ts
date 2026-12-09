// Tests for control/front-end.ts: which front end drives the control layer
// for each terminal and set of options.

import { describe, expect, test } from "vitest";
import { frontEnd } from "../../src/control/front-end.js";

const CONSOLE = { turns: undefined, mcp: false, endTurnOnly: false, window: false };

describe("frontEnd", () => {
	test("reads keys and asks in a terminal, stays open between runs, and waits for Start", () => {
		expect(frontEnd(true, CONSOLE)).toEqual({ asks: true, keys: true, exitAfterStop: false, attachAtLaunch: true, startAtLaunch: false });
	});

	test("starts at launch with --end-turn-only, with keys or not", () => {
		expect(frontEnd(true, { ...CONSOLE, endTurnOnly: true })).toMatchObject({ keys: true, startAtLaunch: true });
		expect(frontEnd(false, { ...CONSOLE, endTurnOnly: true })).toMatchObject({ keys: false, startAtLaunch: true });
	});

	test("asks nothing, starts at launch, and exits after a stop without a terminal", () => {
		expect(frontEnd(false, CONSOLE)).toEqual({ asks: false, keys: false, exitAfterStop: true, attachAtLaunch: true, startAtLaunch: true });
	});

	test.each([
		["--turns", { ...CONSOLE, turns: 1 }],
		["--mcp", { ...CONSOLE, mcp: true }],
	])("asks but reads no keys, starts at launch, and exits after a stop, with %s", (_option, started) => {
		expect(frontEnd(true, started)).toEqual({ asks: true, keys: false, exitAfterStop: true, attachAtLaunch: true, startAtLaunch: true });
	});

	test.each([true, false])("waits for the window with --window, in a terminal or not (%s), also with --end-turn-only", (terminal) => {
		expect(frontEnd(terminal, { ...CONSOLE, endTurnOnly: true, window: true })).toEqual({ asks: false, keys: false, exitAfterStop: false, attachAtLaunch: false, startAtLaunch: false });
	});
});
