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
	test("reads keys in a terminal, draws the full screen, stays open between runs, and opens on the Main menu with no connection saved", () => {
		expect(frontEnd(TERMINAL, CONSOLE)).toEqual({ ok: true, front: { keys: true, screen: "full", exitAfterStop: false, attachAtLaunch: true, connection: "none" } });
	});

	test("with --end-turn-only, reads keys, draws the full screen, and stays open in a terminal, on the built-in agent whatever is saved", () => {
		expect(frontEnd(TERMINAL, { ...CONSOLE, endTurnOnly: true, config: { connection: "mcp" } })).toEqual({ ok: true, front: { ...frontEndOf(TERMINAL, CONSOLE), connection: "agent" } });
	});

	test("prints lines with --plain, and still reads keys", () => {
		expect(frontEnd(TERMINAL, { ...CONSOLE, plain: true })).toEqual({ ok: true, front: { ...frontEndOf(TERMINAL, CONSOLE), screen: "line" } });
	});

	test("prints lines when the output isn't a terminal, and still reads keys", () => {
		expect(frontEnd({ input: true, output: false }, CONSOLE)).toMatchObject({ ok: true, front: { keys: true, screen: "line" } });
	});

	test("with --end-turn-only and no terminal, reads no keys, prints lines, and exits after a stop", () => {
		expect(frontEnd(NO_TERMINAL, { ...CONSOLE, endTurnOnly: true })).toEqual({ ok: true, front: { keys: false, screen: "line", exitAfterStop: true, attachAtLaunch: true, connection: "agent" } });
	});

	test.each([["no flag", CONSOLE], ["--mcp", { ...CONSOLE, mcp: true }]])("refuses a launch with no terminal, with %s", (_case, started) => {
		expect(frontEnd(NO_TERMINAL, started)).toEqual({ ok: false, error: "The bridge has no terminal, so nobody could stop a run. Start it in a terminal" });
	});

	test("reads no keys, prints lines, and exits after a stop, with --mcp, on MCP whatever is saved", () => {
		expect(frontEnd(TERMINAL, { ...CONSOLE, mcp: true, config: { connection: "agent" } })).toEqual({ ok: true, front: { keys: false, screen: "line", exitAfterStop: true, attachAtLaunch: true, connection: "mcp" } });
	});

	test.each([TERMINAL, NO_TERMINAL])("waits for the window with --window, in a terminal or not (%o), also with --end-turn-only, on the Main menu with no connection saved", (terminal) => {
		expect(frontEnd(terminal, { ...CONSOLE, endTurnOnly: true, window: true })).toEqual({ ok: true, front: { keys: false, screen: "line", exitAfterStop: false, attachAtLaunch: false, connection: "none" } });
	});

	test.each([["the window", true, "agent"], ["the window", true, "mcp"], ["the console", false, "agent"], ["the console", false, "mcp"]] as const)("opens %s on the saved connection, %s", (_front, window, saved) => {
		expect(frontEnd(TERMINAL, { ...CONSOLE, window, config: { connection: saved } })).toMatchObject({ ok: true, front: { connection: saved } });
	});
});
