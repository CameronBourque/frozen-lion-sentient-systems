// Tests for control/console/limits-menu.ts: the menu and the questions it
// asks, through scripted answers, over the session limits the control layer
// holds.

import { describe, expect, test, vi } from "vitest";
import { DEFAULT_LIMITS } from "../../../src/config.js";
import { sessionLimits } from "../../../src/control/limits.js";
import { openLimits } from "../../../src/control/console/limits-menu.js";
import type { RunStatus } from "../../../src/control/runs.js";
import type { Ask, AskText, TextAnswer } from "../../../src/model/menu.js";

const BACK = 5;

// A token limit per run from the config file, and a turn count and a cost per
// run set for the session. The menu and the text questions answer in turn
// from the lists, and an answer past the end cancels.
function menuIo(rows: (number | undefined)[], texts: TextAnswer[] = []) {
	const session = sessionLimits({ ...DEFAULT_LIMITS, tokensPerRun: 2000000 });

	session.setTurns(10);
	session.setLimits({ costPerRun: 5 });

	return {
		session,
		control: {
			status: () => ({ limits: session.status() }) as RunStatus,
			setLimits: session.setLimits,
			setTurns: session.setTurns,
			useConfigValue: session.useConfigValue,
		},
		ask: vi.fn<Ask>(() => Promise.resolve(rows.shift())),
		askText: vi.fn<AskText>(() => Promise.resolve(texts.shift())),
	};
}

describe("openLimits", () => {
	test("asks with each limit's value, its override, and Back, which Esc chooses", async () => {
		const io = menuIo([BACK]);

		expect(await openLimits(io)).toBe(true);
		expect(io.ask).toHaveBeenCalledWith("Limits", [
			"Stop after turns    10 (set for this session)",
			"Tokens per turn     no limit",
			"Tokens per run      2,000,000",
			"Cost per turn       no limit",
			"Cost per run        $5.00 (set for this session)",
			"Back",
		], 0, BACK);
	});

	test("returns false when the user cancels", async () => {
		expect(await openLimits(menuIo([undefined]))).toBe(false);
	});

	test("sets a value typed as the menu shows it, then shows the menu again on its row", async () => {
		const io = menuIo([2, 3, BACK], [{ text: " 1,500,000 " }, { text: "$0.25" }]);

		expect(await openLimits(io)).toBe(true);
		expect(io.askText).toHaveBeenCalledWith("Tokens per run, blank for no limit. Now 2,000,000", undefined);
		expect(io.askText).toHaveBeenCalledWith("Cost per turn in US dollars, blank for no limit. Now no limit", undefined);
		expect(io.session.limits()).toMatchObject({ tokensPerRun: 1500000, costPerTurn: 0.25 });
		expect(io.ask.mock.calls.map((call) => call[2])).toEqual([0, 2, 3]);
	});

	test("sets no limit for a blank value", async () => {
		const io = menuIo([2, BACK], [{ text: "  " }]);

		await openLimits(io);

		expect(io.session.limits().tokensPerRun).toBe(-1);
	});

	test("asks again with the refusal, without the field's name, until a value is taken", async () => {
		const io = menuIo([1, BACK], [{ text: "lots" }, { text: "1.5" }, { text: "300" }]);

		await openLimits(io);

		const warnings = io.askText.mock.calls.map((call) => call[1]);

		expect(warnings).toEqual([undefined, "Write -1 for no limit, or a whole number above 0, with no quotes", "Write -1 for no limit, or a whole number above 0, with no quotes"]);
		expect(io.session.limits().tokensPerTurn).toBe(300);
	});

	test("goes back to the menu on Esc, and cancels on Ctrl+C", async () => {
		const back = menuIo([2, BACK], ["back"]);

		expect(await openLimits(back)).toBe(true);
		expect(back.session.limits().tokensPerRun).toBe(2000000);

		expect(await openLimits(menuIo([2], [undefined]))).toBe(false);
	});

	test("asks a row with an override for a new value, or uses the config value", async () => {
		const io = menuIo([0, 0, 4, 1, BACK], [{ text: "3" }]);

		await openLimits(io);

		expect(io.ask).toHaveBeenCalledWith("Stop after turns", ["New value", "Use config value", "Back"], 0, 2);
		expect(io.askText).toHaveBeenCalledWith("Turns to play from the turn in progress, blank for no limit. Now 10", undefined);
		expect(io.session.status()).toMatchObject({ turns: 3, overrides: ["turns"] });
		expect(io.session.limits().costPerRun).toBe(-1);
	});

	test("goes back to the menu, or cancels, from an override's menu", async () => {
		const io = menuIo([0, 2, BACK]);

		expect(await openLimits(io)).toBe(true);
		expect(io.session.status().turns).toBe(10);

		expect(await openLimits(menuIo([0, undefined]))).toBe(false);
	});
});
