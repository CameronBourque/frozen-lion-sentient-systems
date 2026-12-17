// Tests: docs/design/core/picker/menus.md

import { describe, expect, test, vi } from "vitest";
import { type Config, type ModelSetting, NO_PRICE } from "../../../src/config.js";
import { pickSetup, pickerIo } from "../../../src/control/console/pick-setup.js";
import { modelLists } from "../../../src/control/model-lists.js";
import { Logger } from "../../../src/log.js";
import type { Control } from "../../../src/control/control.js";
import { fakeCall } from "../fake-call.js";
import type { ApplySetupResult } from "../../../src/control/setup.js";
import type { Ask, AskText } from "../../../src/model/menu.js";
import type { PickerIo } from "../../../src/model/picker.js";
import { configWithKeys, providersListing } from "../../model/fake-providers.js";

const LISTING = providersListing(() => Promise.resolve({ ok: true, models: [{ id: "model-a", name: "model-a", efforts: ["provider-default"] }] }));
const FAILING = providersListing(() => Promise.resolve({ ok: false, error: "offline" }));
const SAVED: ModelSetting = { mode: "api-key", provider: "openai", id: "model-a", effort: "", price: NO_PRICE };
const WITH_KEY = configWithKeys({ openai: { apiKey: "key" } });
const WITH_SAVED: Config = { ...WITH_KEY, model: SAVED };
const PICKED = { mode: "api-key", provider: "openai", id: "model-a", effort: "provider-default", signIn: undefined };

// API key, then the first row of each menu after it.
const FIRST_ROWS: Ask = () => Promise.resolve(0);

// API key, openai, then the first row of each menu after it.
const OPENAI_ROWS: Ask = (title, labels) => Promise.resolve(title === "Provider" ? labels.indexOf("openai") : 0);

const NO_TEXT: AskText = () => Promise.reject(new Error("unused"));

function fakeControl(...results: ApplySetupResult[]) {
	return { call: fakeCall(() => results.shift() ?? { ok: true }) };
}

function scriptedPickerIo(config: Config, ask: Ask, providers = LISTING): PickerIo & { warnings: string[] } {
	const warnings: string[] = [];
	const lists = modelLists({ config, providers, facts: () => Promise.resolve({ ok: true, facts: {} }), logger: new Logger("error"), now: () => new Date() });

	return { ask, askText: NO_TEXT, setApiKey: () => Promise.resolve({ ok: true }), providers, listModels: lists.read, signIn: () => Promise.reject(new Error("unused")), setKeepSignIn: () => undefined, warn: (text) => warnings.push(text), debug: () => undefined, warnings };
}

describe("pickSetup", () => {
	test("applies and saves a new pick", async () => {
		const control = fakeControl();

		expect(await pickSetup(control, WITH_SAVED, scriptedPickerIo(WITH_SAVED, OPENAI_ROWS))).toBe("applied");
		expect(control.call).toHaveBeenCalledWith("setup", { ...PICKED, save: true });
	});

	test("applies the saved model without saving it again", async () => {
		const control = fakeControl();
		// API key, then Use after the failed list.
		const use: Ask = (title, labels) => Promise.resolve(title === "Run mode" ? 0 : title === "Provider" ? labels.indexOf("openai") : labels.findIndex((label) => label.startsWith("Use")));

		expect(await pickSetup(control, WITH_SAVED, scriptedPickerIo(WITH_SAVED, use, FAILING))).toBe("applied");
		expect(control.call).toHaveBeenCalledWith("setup", { mode: "api-key", provider: "openai", id: "model-a", effort: "", save: false });
	});

	test("warns with the reasons and asks again when the choice can't play", async () => {
		const control = fakeControl({ ok: false, errors: ["openai answered with 401"], problems: { id: "openai answered with 401" } });
		const io = scriptedPickerIo(WITH_KEY, OPENAI_ROWS);

		expect(await pickSetup(control, WITH_KEY, io)).toBe("applied");
		expect(control.call).toHaveBeenCalledTimes(2);
		expect(io.warnings).toEqual(["openai model-a can't play, so pick again: openai answered with 401"]);
	});

	test("applies nothing on Ctrl+C", async () => {
		const control = fakeControl();

		expect(await pickSetup(control, WITH_KEY, scriptedPickerIo(WITH_KEY, () => Promise.resolve(undefined)))).toBe("interrupted");
		expect(control.call).not.toHaveBeenCalled();
	});

	test("applies nothing when the person goes back", async () => {
		const control = fakeControl();
		const back: Ask = (_title, labels) => Promise.resolve(labels.indexOf("Back"));

		expect(await pickSetup(control, WITH_KEY, scriptedPickerIo(WITH_KEY, back), { leave: "back" })).toBe("cancelled");
		expect(control.call).not.toHaveBeenCalled();
	});
});

describe("pickerIo", () => {
	test("signs in, saves the keep answer, holds keys, and reads model lists through the control layer", async () => {
		const call = fakeCall((name) => name === "sign-in" ? { ok: true, done: Promise.resolve({ ok: false, errors: ["cancelled"] }) } : { ok: true });
		const setKeepSignIn = vi.fn<Control["setKeepSignIn"]>();
		const modelOptions = vi.fn<Control["modelOptions"]>(() => Promise.resolve({ ok: false, error: "offline", warnings: [] }));
		const io = pickerIo({ ask: FIRST_ROWS, askText: NO_TEXT }, { call, setKeepSignIn, modelOptions }, LISTING, new Logger("error"));

		io.setKeepSignIn(true);
		expect(await io.signIn("openai")).toEqual({ ok: false, errors: ["cancelled"] });
		expect(await io.listModels({ mode: "api-key", provider: "openai" })).toMatchObject({ ok: false });
		expect(await io.setApiKey("google", "key")).toEqual({ ok: true });
		expect(setKeepSignIn).toHaveBeenCalledWith(true);
		expect(call).toHaveBeenCalledWith("sign-in", { provider: "openai" });
		expect(modelOptions).toHaveBeenCalledWith({ mode: "api-key", provider: "openai" });
		expect(call).toHaveBeenCalledWith("api-key", { provider: "google", key: "key" });
	});

	test("logs the picker's warnings as model warnings, and its skipped menus for debugging", () => {
		const logger = new Logger("error");
		const warn = vi.spyOn(logger, "warn");
		const debug = vi.spyOn(logger, "debug");
		const unused = { call: fakeCall(), setKeepSignIn: () => undefined, modelOptions: () => Promise.reject(new Error("unused")) };
		const io = pickerIo({ ask: FIRST_ROWS, askText: NO_TEXT }, unused, LISTING, logger);

		io.warn("no price");
		io.debug("sign_in_skipped", "Skipped the Sign-in menu");

		expect(warn).toHaveBeenCalledWith("model_warning", "no price");
		expect(debug).toHaveBeenCalledWith("sign_in_skipped", "Skipped the Sign-in menu");
	});
});
