// Tests for control/console/main-menu.ts: the rows the Main menu asks, and
// what each answer does, with a fake control and a menu that answers as given.

import { describe, expect, test, vi } from "vitest";
import type { ConnectionKind } from "../../../src/config.js";
import { type MainMenuIo, askMainMenu } from "../../../src/control/console/main-menu.js";
import type { ControlResult } from "../../../src/control/actions.js";

// A Main menu whose rows answer in turn, whose connect answers as given, and
// whose config file saved the connection given.
function mainMenu(answers: (number | undefined)[], connected: ControlResult[] = [{ ok: true }], saved: ConnectionKind | "" = "") {
	const ask = vi.fn<MainMenuIo["ask"]>(() => Promise.resolve(answers.shift()));
	const connect = vi.fn<MainMenuIo["control"]["connect"]>(() => connected.shift() ?? { ok: true });
	const warn = vi.fn();

	return { control: { connect }, config: { connection: saved }, ask, warn };
}

describe("askMainMenu", () => {
	test("asks who plays the turns, with each connection's name and what plays its turns, then Quit, and no back row", async () => {
		const io = mainMenu([0]);

		await askMainMenu(io);

		const [title, labels, start, back] = io.ask.mock.calls[0];

		expect(title).toBe("Who plays the turns?");
		expect(labels).toHaveLength(3);
		expect(labels[0]).toMatch(/^Built-in agent {4}A model plays each turn/);
		expect(labels[1]).toMatch(/^MCP {15}An MCP client that you prompt/);
		expect(labels[2]).toBe("Quit");
		expect(start).toBe(0);
		expect(back).toBeUndefined();
	});

	test.each([[0, "agent"], [1, "mcp"]] as const)("row %i chooses %s and saves it", async (row, kind) => {
		const io = mainMenu([row]);

		expect(await askMainMenu(io)).toBe("chosen");
		expect(io.control.connect).toHaveBeenCalledExactlyOnceWith(kind, { save: true });
	});

	test("starts on the saved connection", async () => {
		const io = mainMenu([1], undefined, "mcp");

		await askMainMenu(io);

		expect(io.ask.mock.calls[0][2]).toBe(1);
	});

	test("Quit chooses nothing, and Ctrl+C says so", async () => {
		const quit = mainMenu([2]);
		const interrupted = mainMenu([undefined]);

		expect(await askMainMenu(quit)).toBe("quit");
		expect(await askMainMenu(interrupted)).toBe("interrupted");
		expect(quit.control.connect).not.toHaveBeenCalled();
		expect(interrupted.control.connect).not.toHaveBeenCalled();
	});

	test("warns with the reasons of a refused choice, and asks again on its row", async () => {
		const io = mainMenu([1, 0], [{ ok: false, errors: ["A sign-in waits", "Try later"] }]);

		expect(await askMainMenu(io)).toBe("chosen");
		expect(io.warn).toHaveBeenCalledExactlyOnceWith("MCP can't be chosen now: A sign-in waits. Try later");
		expect(io.ask.mock.calls[1][2]).toBe(1);
		expect(io.control.connect).toHaveBeenLastCalledWith("agent", { save: true });
	});
});
