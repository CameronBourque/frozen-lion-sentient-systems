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

	// A control on the launch's connection, whose status listeners the test
	// calls with each connection.
	function saved(applied: ApplySetupResult, atLaunch: Connection = "none") {
		const listeners = new Set<(status: RunStatus) => void>();
		const onStatus = vi.fn<Control["onStatus"]>((listener) => {
			listeners.add(listener);

			return () => listeners.delete(listener);
		});
		const applySetup = vi.fn<Control["applySetup"]>(() => Promise.resolve(applied));
		const logger = new Logger("error");
		const warn = vi.spyOn(logger, "warn");
		const choose = (connection: Connection): void => listeners.forEach((listener) => listener({ connection } as RunStatus));
		const status = (): RunStatus => ({ connection: atLaunch }) as RunStatus;

		return { control: { status, onStatus, applySetup }, logger, warn, choose, listeners };
	}

	test("waits for the built-in agent, then applies the saved model once, unsaved, with no price", async () => {
		const { control, logger, warn, choose, listeners } = saved({ ok: true });
		const done = applySavedSetup(control, CONFIG, logger);

		choose("none");
		choose("mcp");
		expect(control.applySetup).not.toHaveBeenCalled();

		choose("agent");
		await done;
		choose("agent");

		expect(control.applySetup).toHaveBeenCalledTimes(1);
		expect(control.applySetup).toHaveBeenCalledWith({ mode: "api-key", provider: "openai", id: "model-a", effort: "" }, { save: false });
		expect(listeners.size).toBe(0);
		expect(warn).not.toHaveBeenCalled();
	});

	test("applies at once when the launch opens on the built-in agent, and waits for nothing", async () => {
		const { control, logger } = saved({ ok: true }, "agent");

		await applySavedSetup(control, CONFIG, logger);

		expect(control.applySetup).toHaveBeenCalledOnce();
		expect(control.onStatus).not.toHaveBeenCalled();
	});

	test("applies after the status that chose the agent has reached every listener", () => {
		const { control, logger, choose } = saved({ ok: true });

		void applySavedSetup(control, CONFIG, logger);
		choose("agent");

		expect(control.applySetup).not.toHaveBeenCalled();
	});

	test("warns with the reasons when the setup is refused, and leaves the bridge idle", async () => {
		const { control, logger, warn, choose } = saved({ ok: false, errors: ["No provider is picked"], problems: { provider: "No provider is picked" } });
		const done = applySavedSetup(control, CONFIG, logger);

		choose("agent");
		await done;

		expect(warn).toHaveBeenCalledWith("saved_setup_failed", "The saved setup wasn't applied, so no run can start until the setup form sets one up: No provider is picked");
	});

	test("applies nothing, and waits for nothing, with no model saved", async () => {
		const { control, logger, warn, listeners } = saved({ ok: true });

		await applySavedSetup(control, { ...CONFIG, model: { ...CONFIG.model, provider: "", id: "" } }, logger);

		expect(control.onStatus).not.toHaveBeenCalled();
		expect(control.applySetup).not.toHaveBeenCalled();
		expect(listeners.size).toBe(0);
		expect(warn).not.toHaveBeenCalled();
	});
});
