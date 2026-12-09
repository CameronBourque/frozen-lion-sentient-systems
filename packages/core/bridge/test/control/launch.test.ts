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
			start: () => Promise.resolve(step("start")()),
			quit: (reason) => Promise.resolve(step(`quit: ${reason}`)()),
		},
		connect: step("connect"),
		setUp: () => Promise.resolve(step("setUp")()).then(() => go),
		readKeys: step("readKeys"),
	});

	return calls;
}

describe("launch", () => {
	test("in the console, connects before the setup, then reads keys and waits for Start", async () => {
		expect(await launchSteps(frontEnd(true, CONSOLE))).toEqual(["connect", "ready", "setUp", "readKeys"]);
	});

	test("in the console with --end-turn-only, reads keys and starts at once", async () => {
		expect(await launchSteps(frontEnd(true, { ...CONSOLE, endTurnOnly: true }))).toEqual(["connect", "ready", "setUp", "readKeys", "start"]);
	});

	test("without a terminal, connects and starts with no keys", async () => {
		expect(await launchSteps(frontEnd(false, CONSOLE))).toEqual(["connect", "ready", "setUp", "start"]);
	});

	test("with --window, only connects, since the window is attached once the control API listens", async () => {
		expect(await launchSteps(frontEnd(true, { ...CONSOLE, window: true }))).toEqual(["connect", "setUp"]);
	});

	test("quits once the person leaves the picker, with no keys and no run", async () => {
		expect(await launchSteps(frontEnd(true, CONSOLE), false)).toEqual(["connect", "ready", "setUp", "quit: The picker was closed"]);
	});
});
