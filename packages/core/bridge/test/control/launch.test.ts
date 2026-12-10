// Tests for control/launch.ts: the order of each front end's launch steps,
// with steps that record their calls.

import { describe, expect, test } from "vitest";
import { type FrontEnd, frontEnd } from "../../src/control/front-end.js";
import { launch } from "../../src/control/launch.js";

const CONSOLE = { turns: undefined, mcp: false, endTurnOnly: false, window: false };

// Launches with the front end, a setup that answers go, and steps that each
// add their name to the list they return.
async function launchSteps(front: FrontEnd, go = true): Promise<string[]> {
	const calls: string[] = [];

	const step = (name: string) => (): void => {
		calls.push(name);
	};

	await launch({
		front,
		control: {
			ready: step("ready"),
			connect: (kind) => {
				calls.push(`connect ${kind}`);

				return { ok: true };
			},
			start: () => Promise.resolve(step("start")()),
			quit: (reason) => Promise.resolve(step(`quit: ${reason}`)()),
		},
		connect: step("connect game"),
		setUp: () => Promise.resolve(step("setUp")()).then(() => go),
		readKeys: step("readKeys"),
	});

	return calls;
}

describe("launch", () => {
	test("in the console, connects to the game, is attached, and chooses the built-in agent before the setup, then reads keys and waits for Start", async () => {
		expect(await launchSteps(frontEnd(true, CONSOLE))).toEqual(["connect game", "ready", "connect agent", "setUp", "readKeys"]);
	});

	test("in the console with --end-turn-only, reads keys and starts at once", async () => {
		expect(await launchSteps(frontEnd(true, { ...CONSOLE, endTurnOnly: true }))).toEqual(["connect game", "ready", "connect agent", "setUp", "readKeys", "start"]);
	});

	test("without a terminal, connects and starts with no keys", async () => {
		expect(await launchSteps(frontEnd(false, CONSOLE))).toEqual(["connect game", "ready", "connect agent", "setUp", "start"]);
	});

	test("with --window, only connects to the game, since the window is attached once the control API listens and chooses its own connection", async () => {
		expect(await launchSteps(frontEnd(true, { ...CONSOLE, window: true }))).toEqual(["connect game", "setUp"]);
	});

	test("with --mcp, chooses MCP before the setup", async () => {
		expect(await launchSteps(frontEnd(true, { ...CONSOLE, mcp: true }))).toEqual(["connect game", "ready", "connect mcp", "setUp", "start"]);
	});

	test("quits once the person leaves the picker, with no keys and no run", async () => {
		expect(await launchSteps(frontEnd(true, CONSOLE), false)).toEqual(["connect game", "ready", "connect agent", "setUp", "quit: The picker was closed"]);
	});
});
