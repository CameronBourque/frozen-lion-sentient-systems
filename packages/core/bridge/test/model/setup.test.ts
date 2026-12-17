// Tests for model/setup.ts, with fake providers whose modes say whether they
// are ready, a plan login that counts its checks, and fake model lists.

import { describe, expect, test } from "vitest";
import { type Config, type ModelSetting, NO_PRICE } from "../../src/config.js";
import type { ListResult } from "../../src/model/list-models.js";
import type { FactsResult } from "../../src/model/model-facts.js";
import type { CallModeSupport, PlanLogin, ProviderDef, Ready } from "../../src/model/providers/provider.js";
import type { RunMode } from "../../src/model/run-modes.js";
import { type ModelOption, type SetupChoice, type SignInOption, checkSetup, modelOptions, setupOptions, signInOptions } from "../../src/model/setup.js";
import { configWithKeys } from "./fake-providers.js";

const READY: Ready = { ok: true };

const NO_KEY: Ready = { ok: false, reason: "No API key" };

const NO_PLAN: Ready = { ok: false, reason: "No plan" };

function mode(ready: Ready, extra: Partial<CallModeSupport> = {}): CallModeSupport {
	return {
		ready: () => ready,
		model: () => ({ ok: false, error: "unused" }),
		listModels: () => Promise.reject(new Error("setup lists no models")),
		runner: () => ({ ok: false, error: "unused" }),
		...extra,
	};
}

// A plan login that reports the given login, and counts each check.
function planLogin(plan: Ready): { login: PlanLogin; checks: () => number } {
	let checks = 0;

	return {
		login: {
			label: "Claude plan",
			check: () => {
				checks += 1;

				return Promise.resolve(plan);
			},
			use: () => undefined,
		},
		checks: () => checks,
	};
}

// anthropic with a key and a plan login, openai without a key and with a
// browser sign-in, and google with only an API key mode, which has no key.
function fakeProviders(login: PlanLogin, key: Ready = READY): ProviderDef[] {
	return [
		{ name: "anthropic", modes: { "api-key": mode(key), "agent-sdk": mode(READY, { planLogin: login }) } },
		{ name: "openai", modes: { "api-key": mode(NO_KEY), subscription: mode(NO_PLAN, { signIn: { label: "Continue with ChatGPT", run: () => Promise.resolve({ ok: true, secret: "token" }), setKeep: () => undefined } }) } },
		{ name: "google", modes: { "api-key": mode(NO_KEY) } },
	];
}

describe("setupOptions", () => {
	test("lists each run mode with its providers, whether each is ready, and its sign-in", () => {
		const { login, checks } = planLogin(READY);

		expect(setupOptions(configWithKeys({}), fakeProviders(login))).toEqual([
			{
				mode: "api-key",
				label: "API key",
				providers: [
					{ name: "anthropic", ready: READY, signIn: undefined },
					{ name: "openai", ready: NO_KEY, signIn: undefined },
					{ name: "google", ready: NO_KEY, signIn: undefined },
				],
			},
			{ mode: "subscription", label: "Subscription token", providers: [{ name: "openai", ready: NO_PLAN, signIn: "Continue with ChatGPT" }] },
			{ mode: "agent-sdk", label: "Agent SDK", providers: [{ name: "anthropic", ready: READY, signIn: undefined }] },
		]);
		expect(checks()).toBe(0);
	});

	test("lists a run mode that no provider has with no providers", () => {
		const { login } = planLogin(READY);
		const options = setupOptions(configWithKeys({}), fakeProviders(login).filter(({ name }) => name === "google"));

		expect(options.map(({ mode, providers }) => [mode, providers.length])).toEqual([["api-key", 1], ["subscription", 0], ["agent-sdk", 0]]);
	});

	test("reads whether a provider is ready from the config", () => {
		const keyed = mode(READY, { ready: (config) => config.providers.google?.apiKey === undefined ? NO_KEY : READY });
		const providers: ProviderDef[] = [{ name: "google", modes: { "api-key": keyed } }];

		expect(setupOptions(configWithKeys({}), providers)[0].providers[0].ready).toEqual(NO_KEY);
		expect(setupOptions(configWithKeys({ google: { apiKey: "key" } }), providers)[0].providers[0].ready).toEqual(READY);
	});
});

describe("signInOptions", () => {
	test("lists the plan and the API key, each ready or with its reason", async () => {
		const { login, checks } = planLogin(NO_PLAN);

		expect(await signInOptions(configWithKeys({}), fakeProviders(login), "agent-sdk", "anthropic")).toEqual([
			{ choice: "plan", label: "Claude plan", ready: NO_PLAN },
			{ choice: "api-key", label: "API key", ready: READY },
		]);
		expect(checks()).toBe(1);
	});

	test("reads the API key's reason from the provider's API key mode", async () => {
		const { login } = planLogin(READY);
		const options = await signInOptions(configWithKeys({}), fakeProviders(login, NO_KEY), "agent-sdk", "anthropic");

		expect(options.map(({ ready }) => ready)).toEqual([READY, NO_KEY]);
	});

	test("says when the provider has no API key mode", async () => {
		const { login } = planLogin(READY);
		const providers: ProviderDef[] = [{ name: "anthropic", modes: { "agent-sdk": mode(READY, { planLogin: login }) } }];
		const options = await signInOptions(configWithKeys({}), providers, "agent-sdk", "anthropic");

		expect(options[1].ready).toEqual({ ok: false, reason: "anthropic has no API key mode" });
	});

	test.each([
		["a mode without a plan login", "api-key", "anthropic"],
		["a mode the provider doesn't have", "subscription", "anthropic"],
		["a provider that isn't listed", "agent-sdk", "xai"],
	] as const)("lists none for %s, and checks no plan", async (_case, runMode, provider) => {
		const { login, checks } = planLogin(READY);

		expect(await signInOptions(configWithKeys({}), fakeProviders(login), runMode, provider)).toEqual([]);
		expect(checks()).toBe(0);
	});
});

const MODELS: ListResult = { ok: true, models: [{ id: "model-a", name: "Model A" }, { id: "model-b", name: "model-b" }] };

const TOOLS = { supported_parameters: ["tools"], reasoning: {} };

// model-a has a price and names its default effort, and model-b has neither.
const FACTS: FactsResult = {
	ok: true,
	facts: {
		"openai/model-a": { ...TOOLS, pricing: { prompt: "0.000003", completion: "0.000015", input_cache_read: "0.0000003" }, reasoning: { supported_efforts: ["low", "high"], default_effort: "high" } },
		"openai/model-b": TOOLS,
	},
};

const FACTS_FAILED: FactsResult = { ok: false, error: "OpenRouter's model list answered with 503" };

// openai in the given mode, ready or not, with a list that counts its calls.
function listing(ready: Ready, list: ListResult, runMode: RunMode = "api-key"): { providers: ProviderDef[]; calls: () => number } {
	let calls = 0;

	const listModels = () => {
		calls += 1;

		return Promise.resolve(list);
	};

	return { providers: [{ name: "openai", modes: { [runMode]: mode(ready, { listModels }) } }], calls: () => calls };
}

function savedConfig(model: ModelSetting): Config {
	return { ...configWithKeys({}), model };
}

describe("modelOptions", () => {
	test("lists each model with its label, price, and efforts in API key mode", async () => {
		const { providers } = listing(READY, MODELS);
		const listed = await modelOptions(configWithKeys({}), providers, "api-key", "openai", () => Promise.resolve(FACTS));

		expect(listed).toEqual({
			ok: true,
			warnings: [],
			models: [
				{
					id: "model-a",
					label: "Model A (model-a), $3 in, $15 out per million tokens",
					price: { input: 3, output: 15, cacheRead: 0.3, cacheWrite: -1 },
					efforts: [{ effort: "provider-default", label: "provider-default (high)" }, { effort: "low", label: "low" }, { effort: "high", label: "high" }],
				},
				expect.objectContaining({ id: "model-b", label: "model-b, no price", price: NO_PRICE, warning: "OpenRouter lists no price for model-b, so the log shows no cost. Set model.price in the config file to see it" }) as unknown,
			],
		});
	});

	test("shows no price and gives no warning outside API key mode", async () => {
		const { providers } = listing(READY, MODELS, "subscription");
		const listed = await modelOptions(configWithKeys({}), providers, "subscription", "openai", () => Promise.resolve(FACTS));

		expect(listed.ok && listed.models.map(({ label, price, warning }) => ({ label, price, warning }))).toEqual([
			{ label: "Model A (model-a)", price: NO_PRICE, warning: undefined },
			{ label: "model-b", price: NO_PRICE, warning: undefined },
		]);
	});

	test("keeps each price the user saved for the same model, and fills the blank ones", async () => {
		const saved: ModelSetting = { mode: "api-key", provider: "openai", id: "model-a", effort: "", price: { input: 1, output: 2, cacheRead: -1, cacheWrite: -1 } };
		const { providers } = listing(READY, MODELS);
		const listed = await modelOptions(savedConfig(saved), providers, "api-key", "openai", () => Promise.resolve(FACTS));

		expect(listed.ok && listed.models[0].price).toEqual({ input: 1, output: 2, cacheRead: 0.3, cacheWrite: -1 });
	});

	test("refuses with the reason, and fetches nothing, while the provider isn't ready", async () => {
		const { providers, calls } = listing(NO_KEY, MODELS);
		let factsRead = 0;

		const facts = () => {
			factsRead += 1;

			return Promise.resolve(FACTS);
		};

		expect(await modelOptions(configWithKeys({}), providers, "api-key", "openai", facts)).toEqual({ ok: false, error: "No API key", warnings: [] });
		expect([calls(), factsRead]).toEqual([0, 0]);
	});

	test("refuses a provider without the mode", async () => {
		const { providers } = listing(READY, MODELS);

		expect(await modelOptions(configWithKeys({}), providers, "subscription", "openai", () => Promise.resolve(FACTS))).toEqual({ ok: false, error: "openai has no Subscription token mode", warnings: [] });
	});

	test("refuses with the list's error, and warns when OpenRouter's list fails too", async () => {
		const { providers } = listing(READY, { ok: false, error: "openai answered the model list with 401" });

		expect(await modelOptions(configWithKeys({}), providers, "api-key", "openai", () => Promise.resolve(FACTS_FAILED))).toEqual({
			ok: false,
			error: "openai answered the model list with 401",
			warnings: ["OpenRouter's model list answered with 503, so the list holds every model openai has, with no prices"],
		});
	});

	test("keeps only the models that call tools, and refuses when none does", async () => {
		const { providers } = listing(READY, MODELS);
		const facts: FactsResult = { ok: true, facts: { "openai/model-b": TOOLS } };
		const listed = await modelOptions(configWithKeys({}), providers, "api-key", "openai", () => Promise.resolve(facts));

		expect(listed.ok && listed.models.map(({ id }) => id)).toEqual(["model-b"]);
		expect(await modelOptions(configWithKeys({}), providers, "api-key", "openai", () => Promise.resolve({ ok: true, facts: {} }))).toEqual({ ok: false, error: "openai listed no models that call tools", warnings: [] });
	});

	test("lists every model with no price or price warning when OpenRouter's list fails", async () => {
		const { providers } = listing(READY, MODELS);
		const listed = await modelOptions(configWithKeys({}), providers, "api-key", "openai", () => Promise.resolve(FACTS_FAILED));

		expect(listed.warnings).toHaveLength(1);
		expect(listed.ok && listed.models.map(({ id, price, warning }) => ({ id, price, warning }))).toEqual([
			{ id: "model-a", price: NO_PRICE, warning: undefined },
			{ id: "model-b", price: NO_PRICE, warning: undefined },
		]);
	});

	test("keeps a model whose list gives its efforts, and offers those", async () => {
		const { providers } = listing(READY, { ok: true, models: [{ id: "opus", name: "Opus", efforts: ["provider-default", "high"] }] }, "agent-sdk");
		const listed = await modelOptions(configWithKeys({}), providers, "agent-sdk", "openai", () => Promise.resolve(FACTS));

		expect(listed.ok && listed.models[0].efforts).toEqual([{ effort: "provider-default", label: "provider-default" }, { effort: "high", label: "high" }]);
	});
});

const CHOICE: SetupChoice = { mode: "api-key", provider: "openai", id: "model-a", effort: "low" };

const LISTED: ModelOption[] = [{ id: "model-a", label: "Model A", price: NO_PRICE, efforts: [{ effort: "provider-default", label: "provider-default" }, { effort: "low", label: "low" }] }];

const SIGN_INS: SignInOption[] = [{ choice: "plan", label: "Claude plan", ready: NO_PLAN }, { choice: "api-key", label: "API key", ready: READY }];

describe("checkSetup", () => {
	const { providers } = listing(READY, MODELS);

	test("finds nothing in a choice that can play", () => {
		expect(checkSetup(configWithKeys({}), providers, CHOICE, { models: LISTED })).toEqual({});
	});

	test.each([
		["no provider", { provider: "" }, { provider: "No provider is picked" }],
		["a provider without the mode", { mode: "subscription" }, { provider: "openai has no Subscription token mode" }],
		["no model", { id: "" }, { id: "No model is picked" }],
		["a saved model that is gone", { id: "model-gone" }, { id: "openai lists no model model-gone that calls tools" }],
		["no effort", { effort: "" }, { effort: "No effort is picked" }],
		["an effort the model doesn't have", { effort: "high" }, { effort: "model-a has no high effort" }],
	] as const)("names the field for %s", (_case, change, problems) => {
		expect(checkSetup(configWithKeys({}), providers, { ...CHOICE, ...change }, { models: LISTED })).toEqual(problems);
	});

	test("gives the provider's reason when it isn't ready, beside the other fields", () => {
		const notReady = listing(NO_KEY, MODELS).providers;

		expect(checkSetup(configWithKeys({}), notReady, { ...CHOICE, id: "" })).toEqual({ provider: "No API key", id: "No model is picked" });
	});

	test("skips the model list and effort checks without the models", () => {
		expect(checkSetup(configWithKeys({}), providers, { ...CHOICE, id: "model-gone", effort: "" })).toEqual({});
	});

	test("checks the sign-in against the sign-ins it is given", () => {
		const config = configWithKeys({});

		expect(checkSetup(config, providers, { ...CHOICE, signIn: "api-key" }, { signIns: SIGN_INS })).toEqual({});
		expect(checkSetup(config, providers, { ...CHOICE, signIn: "plan" }, { signIns: SIGN_INS })).toEqual({ signIn: "No plan" });
		expect(checkSetup(config, providers, CHOICE, { signIns: SIGN_INS })).toEqual({ signIn: "Pick Claude plan or API key" });
		expect(checkSetup(config, providers, CHOICE, { signIns: [] })).toEqual({});
	});
});
