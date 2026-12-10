// Tests for control/setup-at-launch.ts: the setup each launch applies, with a
// fake model list and a control whose applySetup answers as given, and whose
// status names the connection.

import { describe, expect, test, vi } from "vitest";
import { type Config, type ModelSetting, NO_PRICE } from "../../src/config.js";
import type { ApplySetupResult, Connection, Control, RunStatus } from "../../src/control/runs.js";
import { type LaunchSetup, setUpAtLaunch } from "../../src/control/setup-at-launch.js";
import { Logger } from "../../src/log.js";
import { configWithKeys, providersListing } from "../model/fake-providers.js";

const LISTING = providersListing(() => Promise.resolve({ ok: true, models: [{ id: "model-a", name: "model-a", efforts: ["provider-default"] }] }));
const SAVED: ModelSetting = { mode: "api-key", provider: "openai", id: "model-a", effort: "", price: NO_PRICE };

// A launch with no terminal, the saved model, the built-in agent, and no
// --end-turn-only, unless given.
function launch({ config = { ...configWithKeys({ openai: { apiKey: "key" } }), model: SAVED }, connection = "agent", endTurnOnly = false, result = { ok: true }, ask }: { config?: Config; connection?: Connection; endTurnOnly?: boolean; result?: ApplySetupResult; ask?: LaunchSetup["ask"] } = {}) {
	const applySetup = vi.fn<Control["applySetup"]>(() => Promise.resolve(result));
	const signIn = vi.fn<Control["signIn"]>(() => Promise.resolve({ ok: true }));
	const status = (): RunStatus => ({ connection }) as RunStatus;
	const setup: LaunchSetup = {
		control: { applySetup, signIn, status },
		started: { config, path: "sentient-systems.yaml", endTurnOnly },
		ask,
		providers: LISTING,
		facts: () => Promise.resolve({ ok: true, facts: {} }),
		logger: new Logger("error"),
	};

	return { ...setup, control: { applySetup, signIn, status } };
}

describe("setUpAtLaunch", () => {
	test("with MCP, applies nothing and says the MCP client plays", async () => {
		const setup = launch({ connection: "mcp", endTurnOnly: true });
		const info = vi.spyOn(setup.logger, "info");

		expect(await setUpAtLaunch(setup)).toBe(true);
		expect(setup.control.applySetup).not.toHaveBeenCalled();
		expect(info).toHaveBeenCalledWith("agents_off", expect.any(String), { reason: "mcp" });
	});

	test.each([["--end-turn-only", { endTurnOnly: true }], ["no connection, as the window launches", { connection: "none" as const }]])("with %s, applies nothing", async (_case, options) => {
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

	test("without a terminal, applies the saved model without saving it", async () => {
		const setup = launch();
		const warn = vi.spyOn(setup.logger, "warn");

		expect(await setUpAtLaunch(setup)).toBe(true);
		expect(setup.control.applySetup).toHaveBeenCalledWith({ mode: "api-key", provider: "openai", id: "model-a", effort: "" }, { save: false });
		expect(warn).not.toHaveBeenCalled();
	});

	test("without a terminal, turns the agents off when the saved model is refused", async () => {
		const setup = launch({ result: { ok: false, errors: ["No effort is picked"], problems: { effort: "No effort is picked" } } });
		const warn = vi.spyOn(setup.logger, "warn");

		await setUpAtLaunch(setup);

		expect(warn).toHaveBeenCalledWith("agents_off", "Agents won't play their turns: No effort is picked", { reason: "No effort is picked" });
	});

	// The bug this guards: a plan model played on the paid key with no price.
	test("without a terminal, never plays a saved model outside its own run mode", async () => {
		const setup = launch({ config: { ...configWithKeys({ openai: { apiKey: "key" } }), model: { ...SAVED, mode: "subscription" } } });
		const warn = vi.spyOn(setup.logger, "warn");

		await setUpAtLaunch(setup);

		expect(setup.control.applySetup).not.toHaveBeenCalled();
		expect(warn).toHaveBeenCalledWith("agents_off", expect.stringMatching(/^Agents won't play their turns: openai model-a can't play in Subscription token mode/), expect.anything());
	});

	test("without a terminal, turns the agents off when no model is saved", async () => {
		const setup = launch({ config: configWithKeys({ openai: { apiKey: "key" } }) });
		const warn = vi.spyOn(setup.logger, "warn");

		await setUpAtLaunch(setup);

		expect(setup.control.applySetup).not.toHaveBeenCalled();
		expect(warn).toHaveBeenCalledWith("agents_off", expect.stringContaining("No model is picked"), expect.anything());
	});
});
