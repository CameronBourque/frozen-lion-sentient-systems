// Tests: docs/design/core/bridge-window/control/setup.md

import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { endTurnOnlyRunner } from "../../src/agents/runners/end-turn-only-runner.js";
import { type Config, NO_PRICE } from "../../src/config.js";
import type { SessionStatus } from "../../src/control/session-store.js";
import { type SetupContext, setupCalls } from "../../src/control/setup.js";
import type { ListResult } from "../../src/model/list-models.js";
import type { FactsResult } from "../../src/model/model-facts.js";
import type { CallModeSupport, ProviderDef, Ready, SignInChoice } from "../../src/model/providers/provider.js";
import type { SetupChoice } from "../../src/model/setup.js";
import { configWithKeys, realProviders } from "../model/fake-providers.js";
import { CHOICE, countingLists, pickedConfig, readyOpenAi, setupContext } from "./fake-setup.js";
import { fakeStore } from "./fake-store.js";

const READY: Ready = { ok: true };
const RUNNER = endTurnOnlyRunner();
const TOOLS = { supported_parameters: ["tools"], reasoning: {} };
const KEY = "sk-test-0123456789";

// model-a has a price, and model-b has none.
const FACTS: FactsResult = {
	ok: true,
	facts: {
		"openai/model-a": { ...TOOLS, pricing: { prompt: "0.000003", completion: "0.000015" } },
		"openai/model-b": TOOLS,
	},
};

// The list gives model-a's efforts, so it has no high effort.
const MODELS: ListResult = { ok: true, models: [{ id: "model-a", name: "model-a", efforts: ["provider-default", "low"] }, { id: "model-b", name: "model-b" }] };

let root: string;
let file: string;

beforeEach(() => {
	root = fs.mkdtempSync(path.join(os.tmpdir(), "setup-"));
	file = path.join(root, "sentient-systems.yaml");
});

afterEach(() => {
	vi.restoreAllMocks();
	fs.rmSync(root, { recursive: true, force: true, maxRetries: 3 });
});

interface Fake {
	providers: ProviderDef[];
	// Each list, each sign-in told, and each runner's model, in order.
	calls: string[];
}

// openai's API key and Agent SDK modes, ready unless given.
function fake({ ready = READY, list = MODELS, built = true }: { ready?: Ready; list?: ListResult; built?: boolean } = {}): Fake {
	const calls: string[] = [];
	const mode = (extra: Partial<CallModeSupport> = {}): CallModeSupport => ({
		ready: () => ready,
		model: () => ({ ok: false, error: "unused" }),
		listModels: () => {
			calls.push("list");

			return Promise.resolve(list);
		},
		runner: (config: Config) => {
			calls.push(`runner ${config.model.id}`);

			return built ? { ok: true, runner: RUNNER } : { ok: false, error: "The runner couldn't start" };
		},
		...extra,
	});

	const use = (choice: SignInChoice): void => {
		calls.push(`sign-in ${choice}`);
	};

	return { providers: [{ name: "openai", modes: { "api-key": mode(), "agent-sdk": mode({ planLogin: { label: "Plan", check: () => Promise.resolve(READY), use } }) } }], calls };
}

// The calls over the context, with each model warning it logs.
function calls(context: SetupContext): { setup: ReturnType<typeof setupCalls>; warned: string[] } {
	const warned: string[] = [];

	vi.spyOn(context.logger, "warn").mockImplementation((event, text) => {
		if (event === "model_warning") {
			warned.push(text);
		}
	});

	return { setup: setupCalls(context), warned };
}

// A choice checked against the fake's list, with these facts.
function withFake({ providers }: Fake, facts: FactsResult = FACTS): SetupContext {
	return setupContext({ path: file, providers, facts: () => Promise.resolve(facts) });
}

// OpenAI is ready only with a key.
function keyedOpenAi(): ProviderDef[] {
	const real = realProviders().find(({ name }) => name === "openai")?.modes["api-key"] as CallModeSupport;

	return readyOpenAi().map((provider) => provider.name === "openai" ? { ...provider, modes: { "api-key": { ...provider.modes["api-key"] as CallModeSupport, ready: real.ready } } } : provider);
}

describe("applySetup with a choice that can play", () => {
	test("takes its price from the provider's list and builds the runner for its model", async () => {
		const providers = fake();
		const context = withFake(providers);

		expect(await calls(context).setup.applySetup(CHOICE, { save: false })).toEqual({ ok: true });
		expect(context.store.get().applied).toEqual({ model: { ...CHOICE, price: { input: 3, output: 15, cacheRead: -1, cacheWrite: -1 } }, mode: "api-key", runner: RUNNER });
		expect(providers.calls).toEqual(["list", "runner model-a"]);
	});

	test("logs the model's warning and the list's", async () => {
		const failing = calls(withFake(fake(), { ok: false, error: "OpenRouter is down" }));
		const unpriced = calls(withFake(fake()));
		const context = withFake(fake(), { ok: false, error: "OpenRouter is down" });

		await failing.setup.applySetup({ ...CHOICE, id: "model-b" }, { save: false });
		await unpriced.setup.applySetup({ ...CHOICE, id: "model-b" }, { save: false });
		await calls(context).setup.applySetup({ ...CHOICE, id: "model-b" }, { save: false });

		expect(failing.warned).toEqual(["OpenRouter is down, so the list holds every model openai has, with no prices"]);
		expect(unpriced.warned).toEqual(["OpenRouter lists no price for model-b, so the log shows no cost. Set model.price in the config file to see it"]);
		expect(context.store.get().applied?.model.price).toEqual(NO_PRICE);
	});

	test("tells the plan login the sign-in it names before the list, or the plan when it names none", async () => {
		const named = fake();
		const unnamed = fake();
		const sdk: SetupChoice = { ...CHOICE, mode: "agent-sdk" };

		await calls(withFake(named)).setup.applySetup({ ...sdk, signIn: "api-key" }, { save: false });
		await calls(withFake(unnamed)).setup.applySetup(sdk, { save: false });

		expect(named.calls).toEqual(["sign-in api-key", "list", "runner model-a"]);
		expect(unnamed.calls[0]).toBe("sign-in plan");
	});

	test("shows the check in the status, refusing a second one, then applies the choice", async () => {
		let release: () => void = () => undefined;
		const held = new Promise<FactsResult>((resolve) => {
			release = () => resolve({ ok: true, facts: {} });
		});
		const context = setupContext({ path: file, config: pickedConfig(), facts: () => held });
		const { setup } = calls(context);
		const setups: SessionStatus["setup"][] = [];

		context.store.listen((status) => setups.push(status.setup));

		const applying = setup.applySetup(CHOICE, { save: false });

		expect(context.store.status().actions).toMatchObject({ start: { acts: false, reason: "A setup is being checked" }, setup: { acts: false, reason: "A setup is being checked" } });
		expect(await setup.applySetup(CHOICE, { save: false })).toEqual({ ok: false, errors: ["A setup is being checked"], problems: {} });
		release();
		expect(await applying).toEqual({ ok: true });
		expect(setups).toEqual(["checking", "applied"]);
		expect(context.store.status()).toMatchObject({ model: { provider: "openai", id: "model-a", effort: "provider-default" }, mode: "api-key", actions: { start: { acts: true } } });
	});

	test("logs the model it applies", async () => {
		const context = setupContext({ path: file, config: pickedConfig() });
		const info = vi.spyOn(context.logger, "info");

		await setupCalls(context).applySetup(CHOICE, { save: false });

		expect(info).toHaveBeenCalledWith("model_chosen", "Agents use openai model-a in API key mode, with provider-default effort", { mode: "api-key", provider: "openai", id: "model-a", effort: "provider-default" });
	});

	test("saves the model to the config file only with save", async () => {
		const kept = setupContext({ path: file, config: pickedConfig() });

		fs.writeFileSync(file, "model:\n  provider: openai\n  id: model-z\n");
		await setupCalls(kept).applySetup(CHOICE, { save: false });

		expect(fs.readFileSync(file, "utf8")).toContain("model-z");
		expect(kept.settings.config.model.effort).toBe("");

		const saved = setupContext({ path: file, config: pickedConfig() });

		await setupCalls(saved).applySetup(CHOICE, { save: true });

		expect(fs.readFileSync(file, "utf8")).toContain("id: model-a");
		expect(saved.settings.config.model).toMatchObject({ id: "model-a", effort: "provider-default" });
	});

	test("warns when the save fails, and still applies the setup and keeps it for the session", async () => {
		const context = setupContext({ path: path.join(root, "missing", "sentient-systems.yaml"), config: pickedConfig() });
		const warn = vi.spyOn(context.logger, "warn");

		expect(await setupCalls(context).applySetup(CHOICE, { save: true })).toEqual({ ok: true });
		expect(warn).toHaveBeenCalledWith("setting_warning", expect.stringContaining("Couldn't save model"));
		expect(context.store.status().setup).toBe("applied");
		expect(context.settings.config.model).toMatchObject({ id: "model-a", effort: "provider-default" });
	});
});

describe("applySetup with a choice that can't play", () => {
	test("with a provider that isn't ready fetches nothing", async () => {
		const providers = fake({ ready: { ok: false, reason: "No API key" } });
		const context = withFake(providers);

		expect(await calls(context).setup.applySetup(CHOICE, { save: false })).toEqual({ ok: false, errors: ["No API key"], problems: { provider: "No API key" } });
		expect(providers.calls).toEqual([]);
		expect(context.store.status()).toMatchObject({ setup: "none", model: undefined });
	});

	test("with no provider fetches nothing", async () => {
		const providers = fake();

		expect(await calls(withFake(providers)).setup.applySetup({ ...CHOICE, provider: "" }, { save: false })).toMatchObject({ ok: false, problems: { provider: "No provider is picked" } });
		expect(providers.calls).toEqual([]);
	});

	test("names the model the list doesn't hold, and the effort the model doesn't have", async () => {
		const { setup } = calls(withFake(fake()));

		expect(await setup.applySetup({ ...CHOICE, id: "model-z" }, { save: true })).toEqual({ ok: false, errors: ["openai lists no model model-z that calls tools"], problems: { id: "openai lists no model model-z that calls tools" } });
		expect(await setup.applySetup({ ...CHOICE, effort: "high" }, { save: false })).toMatchObject({ ok: false, problems: { effort: "model-a has no high effort" } });
		expect(fs.existsSync(file)).toBe(false);
	});

	test("names a list that fails on the model", async () => {
		expect(await calls(withFake(fake({ list: { ok: false, error: "openai answered with 401" } }))).setup.applySetup(CHOICE, { save: false })).toEqual({ ok: false, errors: ["openai answered with 401"], problems: { id: "openai answered with 401" } });
	});

	test("gives the reason a runner can't be built", async () => {
		expect(await calls(withFake(fake({ built: false }))).setup.applySetup(CHOICE, { save: false })).toEqual({ ok: false, errors: ["The runner couldn't start"], problems: {} });
	});

	test("refuses with the MCP connection, with the reason", async () => {
		const context = setupContext({ path: file, config: pickedConfig(), store: fakeStore({ connection: "mcp" }) });

		expect(await setupCalls(context).applySetup(CHOICE, { save: false })).toEqual({ ok: false, errors: ["The MCP client plays the turns"], problems: {} });
	});

	test("refuses while a run plays, with the reason", async () => {
		const context = setupContext({ path: file, config: pickedConfig(), store: fakeStore({ phase: "running" }) });

		expect(await setupCalls(context).applySetup(CHOICE, { save: false })).toEqual({ ok: false, errors: ["A run plays"], problems: {} });
		expect(context.store.get().checking).toBe(false);
	});

	test("applies nothing when the bridge quits while the setup is checked", async () => {
		let release: () => void = () => undefined;
		const held = new Promise<FactsResult>((resolve) => {
			release = () => resolve({ ok: true, facts: {} });
		});
		const context = setupContext({ path: file, config: pickedConfig(), facts: () => held });
		const applying = setupCalls(context).applySetup(CHOICE, { save: true });

		context.store.set({ session: "quitting" });
		release();

		expect(await applying).toEqual({ ok: false, errors: ["The bridge is quitting"], problems: {} });
		expect(context.store.status()).toMatchObject({ setup: "none", model: undefined });
		expect(fs.existsSync(file)).toBe(false);
	});
});

describe("setupOptions and signInOptions", () => {
	test("list the run modes and providers, and a provider's sign-ins, with the MCP connection too", async () => {
		const setup = setupCalls(setupContext({ path: file, store: fakeStore({ connection: "mcp" }) }));

		expect(setup.setupOptions().find(({ mode }) => mode === "api-key")?.providers).toContainEqual({ name: "openai", ready: { ok: true }, signIn: undefined });
		expect(await setup.signInOptions({ mode: "api-key", provider: "openai" })).toEqual([]);
	});
});

describe("modelOptions", () => {
	test("gives the menu the list that the setup then checks against, so a pick fetches it once", async () => {
		const counted = countingLists(readyOpenAi());
		const setup = setupCalls(setupContext({ path: file, config: pickedConfig(), providers: counted.providers }));

		expect(await setup.modelOptions({ mode: "api-key", provider: "openai" })).toMatchObject({ ok: true, models: [{ id: "model-a" }] });
		expect(await setup.applySetup(CHOICE, { save: false })).toEqual({ ok: true });
		expect(counted.lists()).toBe(1);
	});

	test("reads a list with the MCP connection, where the setup refuses", async () => {
		const setup = setupCalls(setupContext({ path: file, store: fakeStore({ connection: "mcp" }) }));

		expect(await setup.modelOptions({ mode: "api-key", provider: "openai" })).toMatchObject({ ok: true });
	});
});

describe("apiKey", () => {
	test("gives a held key, a key from the config, or none", () => {
		const setup = setupCalls(setupContext({ path: file, config: configWithKeys({ google: { apiKey: "google-key" } }) }));

		expect(setup.apiKey("openai")).toBe("");
		expect(setup.apiKey("google")).toBe("google-key");

		setup.setApiKey("openai", KEY);

		expect(setup.apiKey("openai")).toBe(KEY);
	});
});

describe("savedSetup", () => {
	test("gives the config file's model with no price, blank while none is saved", () => {
		expect(setupCalls(setupContext({ path: file, config: pickedConfig() })).savedSetup()).toEqual({ mode: "api-key", provider: "openai", id: "model-a", effort: "" });
		expect(setupCalls(setupContext({ path: file })).savedSetup()).toEqual({ mode: "api-key", provider: "", id: "", effort: "" });
	});
});

describe("setApiKey", () => {
	test("holds the key, so the provider is ready and its models list, and logs no key", async () => {
		const context = setupContext({ path: file, providers: keyedOpenAi() });
		const setup = setupCalls(context);
		const records: string[] = [];

		context.logger.level = "debug";
		context.logger.onRecord((record) => records.push(JSON.stringify(record)));

		expect(await setup.modelOptions({ mode: "api-key", provider: "openai" })).toMatchObject({ ok: false, error: expect.stringMatching(/^No API key for openai/) as unknown });
		expect(setup.setApiKey("openai", ` ${KEY} `)).toEqual({ ok: true });
		expect(await setup.modelOptions({ mode: "api-key", provider: "openai" })).toMatchObject({ ok: true });
		expect(context.settings.config.providers.openai?.apiKey).toBe(KEY);
		expect(records.some((record) => record.includes("api_key_set"))).toBe(true);
		expect(records.filter((record) => record.includes(KEY))).toEqual([]);
		expect(fs.existsSync(file)).toBe(false);
	});

	test("drops the kept model lists", async () => {
		const counted = countingLists(readyOpenAi());
		const setup = setupCalls(setupContext({ path: file, providers: counted.providers }));

		await setup.modelOptions({ mode: "api-key", provider: "openai" });
		setup.setApiKey("openai", KEY);
		await setup.modelOptions({ mode: "api-key", provider: "openai" });

		expect(counted.lists()).toBe(2);
	});

	test("writes the key to the config file with its comments once a setup with its provider is saved", async () => {
		const setup = setupCalls(setupContext({ path: file, providers: keyedOpenAi() }));

		fs.writeFileSync(file, "providers:\n  openai:\n    # From the provider's site.\n    apiKey: \"\"\n");
		setup.setApiKey("openai", KEY);

		expect(await setup.applySetup(CHOICE, { save: false })).toEqual({ ok: true });
		expect(fs.readFileSync(file, "utf8")).not.toContain(KEY);
		expect(await setup.applySetup(CHOICE, { save: true })).toEqual({ ok: true });
		// The key keeps the quotes of the value it replaced.
		expect(fs.readFileSync(file, "utf8")).toContain(`providers:\n  openai:\n    # From the provider's site.\n    apiKey: "${KEY}"\n`);
	});

	test("writes no held key of another provider, and a saved key only once", async () => {
		const setup = setupCalls(setupContext({ path: file, providers: keyedOpenAi() }));

		fs.writeFileSync(file, "providers: {}\n");
		setup.setApiKey("openai", KEY);
		setup.setApiKey("google", "google-key");
		await setup.applySetup(CHOICE, { save: true });
		expect(fs.readFileSync(file, "utf8")).not.toContain("google-key");

		// A key written by hand after the save stays, as nothing is held now.
		fs.writeFileSync(file, fs.readFileSync(file, "utf8").replace(KEY, "hand-written"));
		await setup.applySetup(CHOICE, { save: true });
		expect(fs.readFileSync(file, "utf8")).toContain("apiKey: hand-written");
	});

	test("warns once for a key it couldn't save, keeps it for the session, and doesn't try again", async () => {
		const context = setupContext({ path: file, providers: keyedOpenAi() });
		const setup = setupCalls(context);
		const warn = vi.spyOn(context.logger, "warn");

		fs.writeFileSync(file, "providers: {}\n");
		setup.setApiKey("openai", KEY);
		// A folder where the temporary file goes makes the write fail.
		fs.mkdirSync(`${file}.tmp`);
		expect(await setup.applySetup(CHOICE, { save: true })).toEqual({ ok: true });
		expect(warn).toHaveBeenCalledWith("setting_warning", expect.stringMatching(/^Couldn't save providers to .*, so it holds for this session only: /));
		expect(warn.mock.calls.flat().filter((text) => String(text).includes(KEY))).toEqual([]);
		expect(context.settings.config.providers.openai?.apiKey).toBe(KEY);

		fs.rmdirSync(`${file}.tmp`);
		await setup.applySetup(CHOICE, { save: true });
		expect(fs.readFileSync(file, "utf8")).not.toContain(KEY);
	});

	test("refuses an empty key, and a key while the setup action doesn't act", () => {
		const context = setupContext({ path: file, providers: keyedOpenAi() });
		const setup = setupCalls(context);

		expect(setup.setApiKey("openai", "  ")).toEqual({ ok: false, errors: ["The API key for openai is empty"] });
		expect(setupCalls(setupContext({ path: file, store: fakeStore({ connection: "mcp" }) })).setApiKey("openai", KEY)).toEqual({ ok: false, errors: ["The MCP client plays the turns"] });

		setup.setApiKey("openai", KEY);
		context.store.set({ phase: "running" });
		expect(setup.setApiKey("openai", "sk-other")).toEqual({ ok: false, errors: ["A run plays"] });
		expect(context.settings.config.providers.openai?.apiKey).toBe(KEY);
	});
});
