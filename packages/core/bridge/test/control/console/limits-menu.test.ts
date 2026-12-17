// Tests for control/console/limits-menu.ts: the menu and the questions it
// asks, through scripted answers, over the session limits the control layer
// holds.

import { describe, expect, test, vi } from "vitest";
import { DEFAULT_LIMITS } from "../../../src/config.js";
import { type LimitChanges, sessionLimits } from "../../../src/control/limits.js";
import { openLimits } from "../../../src/control/console/limits-menu.js";
import type { RunStatus } from "../../../src/control/runs.js";
import type { Ask, AskText, TextAnswer } from "../../../src/model/menu.js";

const BACK = 5;

// The rows of the question that asks how long a new value holds.
const SESSION_ONLY = 0;
const SAVE = 1;
const SAVE_BACK = 2;

// A token limit per session from the config file, and a turn count and a cost
// per session set for the session. The menu and the text questions answer in
// turn from the lists, and an answer past the end cancels. A saved value
// becomes the config value, as the control layer's save does. The applied
// model has a price unless priced says otherwise.
function menuIo(rows: (number | undefined)[], texts: TextAnswer[] = [], priced = true) {
	const session = sessionLimits({ ...DEFAULT_LIMITS, tokensPerSession: 2000000 });

	session.setLimits({ turnsPerSession: 10 });
	session.setLimits({ costPerSession: 5 });

	return {
		session,
		control: {
			status: () => ({ limits: session.status(), model: { provider: "openai", id: "model-a", effort: "", priced } }) as RunStatus,
			setLimits: vi.fn((changes: LimitChanges, { save }: { save: boolean }) => {
				const result = session.setLimits(changes);

				if (result.ok && save) {
					session.saved(changes);
				}

				return result;
			}),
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
			"Turns per session     0 of 10 (set for this session)",
			"Tokens per turn       no limit",
			"Tokens per session    0 of 2,000,000",
			"Cost per turn         no limit",
			"Cost per session      $0.00 of $5.00 (set for this session)",
			"Back",
		], 0, BACK);
	});

	test("leaves out the cost limits while the applied model has no price", async () => {
		const io = menuIo([3], [], false);
		const shownRows = ["Turns per session     0 of 10 (set for this session)", "Tokens per turn       no limit", "Tokens per session    0 of 2,000,000", "Back"];

		expect(await openLimits(io)).toBe(true);
		expect(io.ask).toHaveBeenCalledWith("Limits", shownRows, 0, 3);
	});

	test("returns false when the user cancels", async () => {
		expect(await openLimits(menuIo([undefined]))).toBe(false);
	});

	test("sets a value typed as the menu shows it, then shows the menu again on its row", async () => {
		const io = menuIo([2, SESSION_ONLY, 3, SESSION_ONLY, BACK], [{ text: " 1,500,000 " }, { text: "$0.25" }]);

		expect(await openLimits(io)).toBe(true);
		expect(io.askText).toHaveBeenCalledWith("Tokens to spend from now, blank for no limit. Now 0 of 2,000,000", { warning: undefined });
		expect(io.askText).toHaveBeenCalledWith("Cost per turn in US dollars, blank for no limit. Now no limit", { warning: undefined });
		expect(io.session.limits()).toMatchObject({ tokensPerSession: 1500000, costPerTurn: 0.25 });
		expect(io.ask).toHaveBeenCalledWith("Tokens per session", ["This session only", "Save to the config file", "Back"], 0, SAVE_BACK);
		expect(io.control.setLimits).toHaveBeenCalledWith({ tokensPerSession: 1500000 }, { save: false });
		expect(io.ask.mock.calls.filter((call) => call[0] === "Limits").map((call) => call[2])).toEqual([0, 2, 3]);
	});

	test("sets no limit for a blank value", async () => {
		const io = menuIo([2, SESSION_ONLY, BACK], [{ text: "  " }]);

		await openLimits(io);

		expect(io.session.limits().tokensPerSession).toBe(-1);
	});

	test("asks again with the refusal, without the field's name, until a value is taken, and asks to save once", async () => {
		const io = menuIo([1, SESSION_ONLY, BACK], [{ text: "lots" }, { text: "1.5" }, { text: "300" }]);

		await openLimits(io);

		const warnings = io.askText.mock.calls.map((call) => call[1]?.warning);

		expect(warnings).toEqual([undefined, "Leave it blank for no limit, or write a whole number above 0.", "Leave it blank for no limit, or write a whole number above 0."]);
		expect(io.session.limits().tokensPerTurn).toBe(300);
		expect(io.ask).toHaveBeenCalledTimes(3);
	});

	test("saves a value to the config file when asked, so it is no longer an override", async () => {
		const io = menuIo([4, 0, SAVE, BACK], [{ text: "7" }]);

		await openLimits(io);

		expect(io.control.setLimits).toHaveBeenCalledWith({ costPerSession: 7 }, { save: true });
		expect(io.session.status()).toMatchObject({ values: { costPerSession: 7 }, overrides: ["turnsPerSession"] });
	});

	test("goes back to the menu, or cancels, from the save question, and sets nothing", async () => {
		const back = menuIo([2, SAVE_BACK, BACK], [{ text: "5" }]);

		expect(await openLimits(back)).toBe(true);
		expect(back.control.setLimits).not.toHaveBeenCalled();

		expect(await openLimits(menuIo([2, undefined], [{ text: "5" }]))).toBe(false);
	});

	test("goes back to the menu on Esc, and cancels on Ctrl+C", async () => {
		const back = menuIo([2, BACK], ["back"]);

		expect(await openLimits(back)).toBe(true);
		expect(back.session.limits().tokensPerSession).toBe(2000000);

		expect(await openLimits(menuIo([2], [undefined]))).toBe(false);
	});

	test("asks a row with an override for a new value, or uses the config value", async () => {
		const io = menuIo([0, 0, SESSION_ONLY, 4, 1, BACK], [{ text: "3" }]);

		await openLimits(io);

		expect(io.ask).toHaveBeenCalledWith("Turns per session", ["New value", "Use config value", "Back"], 0, 2);
		expect(io.askText).toHaveBeenCalledWith("Turns to play from now, blank for no limit. Now 0 of 10", { warning: undefined });
		expect(io.session.status()).toMatchObject({ values: { turnsPerSession: 3 }, overrides: ["turnsPerSession"] });
		expect(io.session.limits().costPerSession).toBe(-1);
	});

	test("goes back to the menu, or cancels, from an override's menu", async () => {
		const io = menuIo([0, 2, BACK]);

		expect(await openLimits(io)).toBe(true);
		expect(io.session.status().values.turnsPerSession).toBe(10);

		expect(await openLimits(menuIo([0, undefined]))).toBe(false);
	});
});
