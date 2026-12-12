// Tests for control/setup-at-launch.ts: the setup each launch applies, with a
// fake model list and a control whose applySetup answers as given, and whose
// status names the connection.

import { describe, expect, test, vi } from "vitest";
import { type Config, type ModelSetting, NO_PRICE } from "../../src/config.js";
import { modelLists } from "../../src/control/model-lists.js";
import type { ApplySetupResult, Connection, Control, RunStatus } from "../../src/control/runs.js";
import { type LaunchSetup, applySavedSetup, setUpAtLaunch } from "../../src/control/setup-at-launch.js";
import { Logger } from "../../src/log.js";
import { configWithKeys, providersListing } from "../model/fake-providers.js";

const LISTING = providersListing(() => Promise.resolve({ ok: true, models: [{ id: "model-a", name: "model-a", efforts: ["provider-default"] }] }));
const SAVED: ModelSetting = { mode: "api-key", provider: "openai", id: "model-a", effort: "", price: NO_PRICE };

const FIRST_ROW: LaunchSetup["ask"] = () => Promise.resolve(0);

interface LaunchOptions {
	config?: Config;
	connection?: Connection;
	endTurnOnly?: boolean;
	result?: ApplySetupResult;
	ask?: LaunchSetup["ask"];
}

// A launch in a terminal that picks the first row, with the saved model, the
// built-in agent, and no --end-turn-only, unless given.
function launch({ config = { ...configWithKeys({ openai: { apiKey: "key" } }), model: SAVED }, connection = "agent", endTurnOnly = false, result = { ok: true }, ask = FIRST_ROW }: LaunchOptions = {}) {
	const applySetup = vi.fn<Control["applySetup"]>(() => Promise.resolve(result));
	const signIn = vi.fn<Control["signIn"]>(() => Promise.resolve({ ok: true }));
	const status = (): RunStatus => ({ connection }) as RunStatus;
	const logger = new Logger("error");
	const { read: modelOptions } = modelLists({ config, providers: LISTING, facts: () => Promise.resolve({ ok: true, facts: {} }), logger, now: () => new Date() });
	const setup: LaunchSetup = {
		control: { applySetup, signIn, modelOptions, status },
		started: { config, path: "sentient-systems.yaml", endTurnOnly },
		ask,
		providers: LISTING,
		logger,
	};

	return { ...setup, control: { applySetup, signIn, modelOptions, status } };
}

describe("setUpAtLaunch", () => {
	test("with MCP, applies nothing and says the MCP client plays", async () => {
		const setup = launch({ connection: "mcp", endTurnOnly: true });
		const info = vi.spyOn(setup.logger, "info");

		expect(await setUpAtLaunch(setup)).toBe(true);
		expect(setup.control.applySetup).not.toHaveBeenCalled();
		expect(info).toHaveBeenCalledWith("agents_off", expect.any(String), { reason: "mcp" });
	});

	test.each([["--end-turn-only", { endTurnOnly: true }], ["no connection", { connection: "none" as const }]])("with %s, applies nothing", async (_case, options) => {
		const setup = launch(options);

		expect(await setUpAtLaunch(setup)).toBe(true);
		expect(setup.control.applySetup).not.toHaveBeenCalled();
	});

	test("in a terminal, applies the picker's choice, and is false on Ctrl+C", async () => {
		const picked = launch({ ask: () => Promise.resolve(0) });
		const quit = launch({ ask: () => Promise.resolve(undefined) });

		expect(await setUpAtLaunch(picked)).toBe(true);
		expect(picked.control.applySetup).toHaveBeenCalledWith(expect.objectContaining({ id: "model-a", effort: "provider-default" }), { save: true });
		expect(await setUpAtLaunch(quit)).toBe(false);
	});
});

describe("applySavedSetup", () => {
	const CONFIG = { ...configWithKeys({ openai: { apiKey: "key" } }), model: { ...SAVED, price: { input: 1, output: 2, cacheRead: -1, cacheWrite: -1 } } };

	function saved(connected: Awaited<ReturnType<Control["connect"]>>, applied: ApplySetupResult) {
		const connect = vi.fn<Control["connect"]>(() => connected);
		const applySetup = vi.fn<Control["applySetup"]>(() => Promise.resolve(applied));
		const logger = new Logger("error");
		const warn = vi.spyOn(logger, "warn");

		return { control: { connect, applySetup }, logger, warn };
	}

	test("chooses the built-in agent and applies the saved model, unsaved, with no price", async () => {
		const { control, logger, warn } = saved({ ok: true }, { ok: true });

		await applySavedSetup(control, CONFIG, logger);

		expect(control.connect).toHaveBeenCalledWith("agent");
		expect(control.applySetup).toHaveBeenCalledWith({ mode: "api-key", provider: "openai", id: "model-a", effort: "" }, { save: false });
		expect(warn).not.toHaveBeenCalled();
	});

	test("warns with the reasons when the setup is refused, and leaves the bridge idle", async () => {
		const { control, logger, warn } = saved({ ok: true }, { ok: false, errors: ["No provider is picked"], problems: { provider: "No provider is picked" } });

		await applySavedSetup(control, CONFIG, logger);

		expect(warn).toHaveBeenCalledWith("saved_setup_failed", "The saved setup wasn't applied, so no run can start. Fix the model in the config file and launch again: No provider is picked");
	});

	test("warns and applies nothing when the connection is refused", async () => {
		const { control, logger, warn } = saved({ ok: false, errors: ["A run plays"] }, { ok: true });

		await applySavedSetup(control, CONFIG, logger);

		expect(control.applySetup).not.toHaveBeenCalled();
		expect(warn).toHaveBeenCalledWith("saved_setup_failed", expect.stringContaining("A run plays"));
	});
});
