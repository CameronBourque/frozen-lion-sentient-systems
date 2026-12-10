// Tests for control/launch.ts: the order of each front end's launch steps,
// with steps that record their calls.

import { describe, expect, test } from "vitest";
import { type FrontEnd, frontEnd } from "../../src/control/front-end.js";
import { launch } from "../../src/control/launch.js";

const CONSOLE = { mcp: false, endTurnOnly: false, window: false };

// The front end for a launch that frontEnd allows.
function allowed(terminal: boolean, started: typeof CONSOLE): FrontEnd {
	const chosen = frontEnd(terminal, started);

	if (!chosen.ok) {
		throw new Error(chosen.error);
	}

	return chosen.front;
}

// Launches with the front end, a setup that answers go, and steps that each
// add their name to the list they return.
async function launchSteps(terminal: boolean, started: typeof CONSOLE, go = true): Promise<string[]> {
	const calls: string[] = [];

	const step = (name: string) => (): void => {
		calls.push(name);
	};

	await launch({
		front: allowed(terminal, started),
		control: {
			ready: step("ready"),
			connect: (kind) => {
				calls.push(`connect ${kind}`);

				return { ok: true };
			},
			start: () => Promise.resolve(step("start")()),
			quit: (reason) => Promise.resolve(step(`quit: ${reason}`)()),
		},
		endTurnOnly: started.endTurnOnly,
		connect: step("connect game"),
		setUp: () => Promise.resolve(step("setUp")()).then(() => go),
		readKeys: step("readKeys"),
	});

	return calls;
}

describe("launch", () => {
	test("in the console, connects to the game, is attached, and chooses the built-in agent before the setup, then reads keys and waits for Start", async () => {
		expect(await launchSteps(true, CONSOLE)).toEqual(["connect game", "ready", "connect agent", "setUp", "readKeys"]);
	});

	test("in the console with --end-turn-only, reads keys and starts at once", async () => {
		expect(await launchSteps(true, { ...CONSOLE, endTurnOnly: true })).toEqual(["connect game", "ready", "connect agent", "setUp", "readKeys", "start"]);
	});

	test("with --end-turn-only and no terminal, sets up nothing and starts with no keys", async () => {
		expect(await launchSteps(false, { ...CONSOLE, endTurnOnly: true })).toEqual(["connect game", "ready", "connect agent", "start"]);
	});

	test("with --window, only connects to the game, since the window is attached once the control API listens and starts its own runs", async () => {
		expect(await launchSteps(true, { ...CONSOLE, endTurnOnly: true, window: true })).toEqual(["connect game"]);
	});

	test("with --mcp, chooses MCP before the setup, and waits", async () => {
		expect(await launchSteps(true, { ...CONSOLE, mcp: true })).toEqual(["connect game", "ready", "connect mcp", "setUp"]);
	});

	test("quits once the person leaves the picker, with no keys and no run", async () => {
		expect(await launchSteps(true, CONSOLE, false)).toEqual(["connect game", "ready", "connect agent", "setUp", "quit: The picker was closed"]);
	});
});
