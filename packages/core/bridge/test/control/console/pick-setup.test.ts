// Tests for control/console/pick-setup.ts: the picker's choice is applied,
// with scripted menus, a fake model list, and a control whose applySetup
// answers as given.

import { describe, expect, test, vi } from "vitest";
import { type ModelSetting, NO_PRICE } from "../../../src/config.js";
import { pickSetup, pickerIo } from "../../../src/control/console/pick-setup.js";
import { Logger } from "../../../src/log.js";
import type { ApplySetupResult, Control } from "../../../src/control/runs.js";
import type { Ask } from "../../../src/model/menu.js";
import type { PickerIo } from "../../../src/model/picker.js";
import { configWithKeys, providersListing } from "../../model/fake-providers.js";

const LISTING = providersListing(() => Promise.resolve({ ok: true, models: [{ id: "model-a", name: "model-a", efforts: ["provider-default"] }] }));
const FAILING = providersListing(() => Promise.resolve({ ok: false, error: "offline" }));
const SAVED: ModelSetting = { mode: "api-key", provider: "openai", id: "model-a", effort: "", price: NO_PRICE };
const PICKED = { mode: "api-key", provider: "openai", id: "model-a", effort: "provider-default", signIn: undefined };

// API key, then the first row of each menu after it.
const FIRST_ROWS: Ask = () => Promise.resolve(0);

// A control whose applySetup answers with each result in turn.
function fakeControl(...results: ApplySetupResult[]) {
	return { applySetup: vi.fn(() => Promise.resolve(results.shift() ?? { ok: true as const })) };
}

function scriptedPickerIo(ask: Ask, providers = LISTING): PickerIo & { warnings: string[] } {
	const warnings: string[] = [];

	return { ask, providers, facts: () => Promise.resolve({ ok: true, facts: {} }), signIn: () => Promise.reject(new Error("unused")), warn: (text) => warnings.push(text), debug: () => undefined, warnings };
}

describe("pickSetup", () => {
	test("applies and saves a new pick", async () => {
		const control = fakeControl();

		expect(await pickSetup(control, { ...configWithKeys({ openai: { apiKey: "key" } }), model: SAVED }, scriptedPickerIo(FIRST_ROWS))).toBe("applied");
		expect(control.applySetup).toHaveBeenCalledWith(PICKED, { save: true });
	});

	test("applies the saved model without saving it again", async () => {
		const control = fakeControl();
		// API key, then Use after the failed list.
		const use: Ask = (title, labels) => Promise.resolve(title === "Run mode" ? 0 : labels.findIndex((label) => label.startsWith("Use")));

		expect(await pickSetup(control, { ...configWithKeys({ openai: { apiKey: "key" } }), model: SAVED }, scriptedPickerIo(use, FAILING))).toBe("applied");
		expect(control.applySetup).toHaveBeenCalledWith({ mode: "api-key", provider: "openai", id: "model-a", effort: "" }, { save: false });
	});

	test("warns with the reasons and asks again when the choice can't play", async () => {
		const control = fakeControl({ ok: false, errors: ["openai answered with 401"], problems: { id: "openai answered with 401" } });
		const io = scriptedPickerIo(FIRST_ROWS);

		expect(await pickSetup(control, configWithKeys({ openai: { apiKey: "key" } }), io)).toBe("applied");
		expect(control.applySetup).toHaveBeenCalledTimes(2);
		expect(io.warnings).toEqual(["openai model-a can't play, so pick again: openai answered with 401"]);
	});

	test("applies nothing on Ctrl+C", async () => {
		const control = fakeControl();

		expect(await pickSetup(control, configWithKeys({ openai: { apiKey: "key" } }), scriptedPickerIo(() => Promise.resolve(undefined)))).toBe("interrupted");
		expect(control.applySetup).not.toHaveBeenCalled();
	});

	test("applies nothing when the person goes back", async () => {
		const control = fakeControl();
		const back: Ask = (_title, labels) => Promise.resolve(labels.indexOf("Back"));

		expect(await pickSetup(control, configWithKeys({ openai: { apiKey: "key" } }), scriptedPickerIo(back), { leave: "back" })).toBe("cancelled");
		expect(control.applySetup).not.toHaveBeenCalled();
	});
});

describe("pickerIo", () => {
	test("signs in through the control layer", async () => {
		const signIn = vi.fn<Control["signIn"]>(() => Promise.resolve({ ok: true }));
		const io = pickerIo(FIRST_ROWS, { signIn }, LISTING, () => Promise.resolve({ ok: true, facts: {} }), new Logger("error"));

		expect(await io.signIn("openai", { keep: true })).toEqual({ ok: true });
		expect(signIn).toHaveBeenCalledWith("openai", { keep: true });
	});

	test("logs the picker's warnings as model warnings, and its skipped menus for debugging", () => {
		const logger = new Logger("error");
		const warn = vi.spyOn(logger, "warn");
		const debug = vi.spyOn(logger, "debug");
		const unused = { signIn: () => Promise.reject(new Error("unused")) };
		const io = pickerIo(FIRST_ROWS, unused, LISTING, () => Promise.resolve({ ok: true, facts: {} }), logger);

		io.warn("no price");
		io.debug("sign_in_skipped", "Skipped the Sign-in menu");

		expect(warn).toHaveBeenCalledWith("model_warning", "no price");
		expect(debug).toHaveBeenCalledWith("sign_in_skipped", "Skipped the Sign-in menu");
	});
});
