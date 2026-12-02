// Tests for model/choose.ts: the picker's choice is saved and logged, and
// without a terminal the saved model is checked, with a log file in a
// temporary folder.

import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { type Config, DEFAULT_JOURNAL_ENTRIES, DEFAULT_LIMITS, DEFAULT_MCP_PORT, type ModelSetting, NO_PRICE, parseConfig } from "../../src/config.js";
import { NO_MODEL } from "../no-model.js";
import { startConfig } from "../../src/load-config.js";
import { Logger } from "../../src/log.js";
import { type ChooseIo, chooseModel } from "../../src/model/choose.js";
import type { CallModeSupport } from "../../src/model/providers/provider.js";
import { providersListing } from "./fake-providers.js";

const LISTING = providersListing(() => Promise.resolve({ ok: true, models: [{ id: "model-a", name: "model-a" }] }));
const FACTS: ChooseIo["facts"] = () => Promise.resolve({ ok: true, facts: { "openai/model-a": { supported_parameters: ["tools"] } } });

let folder: string;
let file: string;
// The example config the bridge writes, which each test starts from.
let example: string;
let logger: Logger;

beforeEach(() => {
	folder = fs.mkdtempSync(path.join(os.tmpdir(), "sentient-systems-"));
	file = path.join(folder, "sentient-systems.yaml");
	startConfig({ args: ["--config", file], cwd: folder, execPath: "", isExecutable: false, env: {} });
	example = fs.readFileSync(file, "utf8");
	logger = new Logger("debug", "");
});

afterEach(() => {
	vi.restoreAllMocks();
	fs.rmSync(folder, { recursive: true, force: true });
});

function configWith(model: ModelSetting): Config {
	return { schemaVersion: 1, logLevel: "decisions", providers: { openai: { apiKey: "key" } }, model, mcpPort: DEFAULT_MCP_PORT, journalEntries: DEFAULT_JOURNAL_ENTRIES, limits: DEFAULT_LIMITS };
}

// Answers every menu with its first row.
const FIRST_ROWS: ChooseIo["ask"] = () => Promise.resolve(0);

// LISTING, with an OpenAI plan that lists model-a.
function withPlan(ready: CallModeSupport["ready"]): ChooseIo["providers"] {
	const plan: CallModeSupport = {
		ready,
		listModels: () => Promise.resolve({ ok: true, models: [{ id: "model-a", name: "model-a" }] }),
		model: () => ({ ok: false, error: "unused" }),
		runner: () => ({ ok: false, error: "unused" }),
	};

	return LISTING.map((provider) => provider.name === "openai" ? { ...provider, modes: { ...provider.modes, subscription: plan } } : provider);
}

describe("in a terminal", () => {
	test("uses, saves, and logs the picked model", async () => {
		const config = configWith(NO_MODEL);
		const info = vi.spyOn(logger, "info");

		expect(await chooseModel(config, file, logger, { ask: FIRST_ROWS, providers: LISTING, facts: FACTS })).toEqual({ result: "play", mode: "api-key" });

		const picked = { mode: "api-key", provider: "openai", id: "model-a", effort: "provider-default", price: NO_PRICE };

		expect(config.model).toEqual(picked);
		expect(parseConfig(fs.readFileSync(file, "utf8"))).toMatchObject({ ok: true, config: { model: picked } });
		expect(info).toHaveBeenCalledWith("model_chosen", "Agents use openai model-a in API key mode, with provider-default effort", { mode: "api-key", provider: "openai", id: "model-a", effort: "provider-default" });
	});

	test("names the picked run mode in the log", async () => {
		const providers = withPlan(() => ({ ok: true }));
		// Subscription token, then the first row of each menu after it.
		const subscription: ChooseIo["ask"] = (title) => Promise.resolve(title === "Run mode" ? 1 : 0);
		const info = vi.spyOn(logger, "info");

		expect(await chooseModel(configWith(NO_MODEL), file, logger, { ask: subscription, providers, facts: FACTS })).toEqual({ result: "play", mode: "subscription" });

		expect(info).toHaveBeenCalledWith("model_chosen", "Agents use openai model-a in Subscription token mode, with provider-default effort", expect.objectContaining({ mode: "subscription" }));
	});

	test("logs a plan's model when no provider has an API key", async () => {
		const providers = withPlan(() => ({ ok: true }));
		const subscription: ChooseIo["ask"] = (title) => Promise.resolve(title === "Run mode" ? 1 : 0);
		const info = vi.spyOn(logger, "info");

		expect(await chooseModel({ ...configWith(NO_MODEL), providers: {} }, file, logger, { ask: subscription, providers, facts: FACTS })).toEqual({ result: "play", mode: "subscription" });
		expect(info).toHaveBeenCalledWith("model_chosen", expect.stringMatching(/in Subscription token mode/), expect.objectContaining({ mode: "subscription" }));
	});

	test("returns no mode when the user cancels", async () => {
		const cancel: ChooseIo["ask"] = () => Promise.resolve(undefined);

		expect(await chooseModel(configWith(NO_MODEL), file, logger, { ask: cancel, providers: LISTING, facts: FACTS })).toEqual({ result: "cancelled" });
	});

	test("returns no mode when the user quits after the list fails", async () => {
		const warn = vi.spyOn(logger, "warn");
		const failing = providersListing(() => Promise.resolve({ ok: false, error: "offline" }));
		// API key, then Quit after the failed list.
		const quit: ChooseIo["ask"] = (title, labels) => Promise.resolve(title === "Run mode" ? 0 : labels.indexOf("Quit"));

		expect(await chooseModel(configWith(NO_MODEL), file, logger, { ask: quit, providers: failing, facts: FACTS })).toEqual({ result: "cancelled" });
		expect(warn).toHaveBeenCalledWith("model_warning", "offline");
	});

	test("keeps and logs the saved model without saving it again", async () => {
		const info = vi.spyOn(logger, "info");
		const failing = providersListing(() => Promise.resolve({ ok: false, error: "offline" }));
		const saved: ModelSetting = { mode: "api-key", provider: "openai", id: "model-a", effort: "", price: NO_PRICE };
		// API key, then Use after the failed list.
		const use: ChooseIo["ask"] = (title, labels) => Promise.resolve(title === "Run mode" ? 0 : labels.findIndex((label) => label.startsWith("Use")));

		expect(await chooseModel(configWith(saved), file, logger, { ask: use, providers: failing, facts: FACTS })).toEqual({ result: "play", mode: "api-key" });
		expect(info).toHaveBeenCalledWith("model_chosen", expect.stringMatching(/^Agents use openai model-a in API key mode/), expect.objectContaining({ mode: "api-key" }));
		expect(fs.readFileSync(file, "utf8")).toBe(example);
	});

	test("warns when it can't save the choice", async () => {
		const warn = vi.spyOn(logger, "warn");

		await chooseModel(configWith(NO_MODEL), path.join(folder, "missing", "sentient-systems.yaml"), logger, { ask: FIRST_ROWS, providers: LISTING, facts: FACTS });

		expect(warn).toHaveBeenCalledWith("model_warning", expect.stringMatching(/^Couldn't save the model/));
	});
});

describe("without a terminal", () => {
	const PLAN_MODEL: ModelSetting = { mode: "subscription", provider: "openai", id: "model-a", effort: "", price: NO_PRICE };

	test("logs the saved model, with the provider's default effort when it is blank", async () => {
		const info = vi.spyOn(logger, "info");
		const saved: ModelSetting = { mode: "api-key", provider: "openai", id: "model-a", effort: "", price: NO_PRICE };

		expect(await chooseModel(configWith(saved), file, logger, { providers: LISTING, facts: FACTS })).toEqual({ result: "play", mode: "api-key" });
		expect(info).toHaveBeenCalledWith("model_chosen", "Agents use openai model-a in API key mode, with the provider's default effort", { mode: "api-key", provider: "openai", id: "model-a", effort: "" });
	});

	test("plays a saved plan model in its own run mode", async () => {
		const info = vi.spyOn(logger, "info");

		expect(await chooseModel(configWith(PLAN_MODEL), file, logger, { providers: withPlan(() => ({ ok: true })), facts: FACTS })).toEqual({ result: "play", mode: "subscription" });
		expect(info).toHaveBeenCalledWith("model_chosen", expect.stringMatching(/in Subscription token mode/), expect.objectContaining({ mode: "subscription" }));
	});

	// The bug this guards: a plan model played on the paid key with no price.
	test("never plays a signed-out plan model on an API key", async () => {
		const info = vi.spyOn(logger, "info");
		const signedOut = withPlan(() => ({ ok: false, reason: "Not signed in to a ChatGPT plan" }));

		expect(await chooseModel(configWith(PLAN_MODEL), file, logger, { providers: signedOut, facts: FACTS })).toEqual({
			result: "cant-play",
			reason: "openai model-a can't play in Subscription token mode: Not signed in to a ChatGPT plan. Start the bridge in a terminal to fix it or pick another model",
		});
		expect(info).not.toHaveBeenCalled();
	});

	test("can't play a saved mode that the provider doesn't have", async () => {
		expect(await chooseModel(configWith(PLAN_MODEL), file, logger, { providers: LISTING, facts: FACTS })).toEqual({ result: "cant-play", reason: expect.stringMatching(/^openai model-a can't play in Subscription token mode: openai has no Subscription token mode\./) as unknown });
	});

	test("can't play an API key model when its provider has no key", async () => {
		const config = { ...configWith({ mode: "api-key", provider: "openai", id: "model-a", effort: "", price: NO_PRICE }), providers: {} };

		expect(await chooseModel(config, file, logger, { providers: LISTING, facts: FACTS })).toEqual({ result: "cant-play", reason: expect.stringMatching(/in API key mode: No API key for openai/) as unknown });
	});

	test("can't play when no model is saved, and doesn't write the file", async () => {
		expect(await chooseModel(configWith(NO_MODEL), file, logger, { providers: LISTING, facts: FACTS })).toEqual({ result: "cant-play", reason: expect.stringMatching(/^No model is picked/) as unknown });
		expect(fs.readFileSync(file, "utf8")).toBe(example);
	});
});
