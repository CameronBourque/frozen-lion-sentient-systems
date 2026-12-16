// Tests for control/launch.ts: the order of each front end's launch steps,
// with steps that record their calls.

import { describe, expect, test } from "vitest";
import { type FrontEnd, frontEnd } from "../../src/control/front-end.js";
import { launch } from "../../src/control/launch.js";

const CONSOLE = { mcp: false, endTurnOnly: false, window: false, plain: false, config: { connection: "" } } as const;

// The front end for a launch that frontEnd allows.
function allowed(terminal: boolean, started: Parameters<typeof frontEnd>[1]): FrontEnd {
	const chosen = frontEnd({ input: terminal, output: terminal }, started);

	if (!chosen.ok) {
		throw new Error(chosen.error);
	}

	return chosen.front;
}

// Launches with the front end, and steps that each add their name to the list
// they return.
async function launchSteps(terminal: boolean, started: Parameters<typeof frontEnd>[1]): Promise<string[]> {
	const calls: string[] = [];

	const step = (name: string) => (): void => {
		calls.push(name);
	};

	await launch({
		front: allowed(terminal, started),
		control: {
			ready: step("ready"),
			start: () => Promise.resolve(step("start")()),
		},
		endTurnOnly: started.endTurnOnly,
		connect: step("connect game"),
		readKeys: step("readKeys"),
	});

	return calls;
}

describe("launch", () => {
	test("in the console, connects to the game, is attached before its keys, then reads them and waits for Start", async () => {
		expect(await launchSteps(true, CONSOLE)).toEqual(["connect game", "ready", "readKeys"]);
	});

	test("in the console with --end-turn-only, reads keys and starts at once", async () => {
		expect(await launchSteps(true, { ...CONSOLE, endTurnOnly: true })).toEqual(["connect game", "ready", "readKeys", "start"]);
	});

	test("with --end-turn-only and no terminal, sets up nothing and starts with no keys", async () => {
		expect(await launchSteps(false, { ...CONSOLE, endTurnOnly: true })).toEqual(["connect game", "ready", "start"]);
	});

	test("with --window, only connects to the game, since the window is attached once the control API listens and starts its own runs", async () => {
		expect(await launchSteps(true, { ...CONSOLE, endTurnOnly: true, window: true })).toEqual(["connect game"]);
	});

	test("with --mcp, is attached and waits, with no keys", async () => {
		expect(await launchSteps(true, { ...CONSOLE, mcp: true })).toEqual(["connect game", "ready"]);
	});
});
