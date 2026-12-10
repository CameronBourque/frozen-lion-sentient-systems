// Tests for control/setup.ts: a setup built from a choice, with fake providers
// whose model lists count their calls and whose plan login records its sign-in,
// read through the control layer's model lists.

import { describe, expect, test } from "vitest";
import { endTurnOnlyRunner } from "../../src/agents/runners/end-turn-only-runner.js";
import type { Config } from "../../src/config.js";
import { modelLists } from "../../src/control/model-lists.js";
import { buildSetup } from "../../src/control/setup.js";
import type { ListResult } from "../../src/model/list-models.js";
import type { FactsResult } from "../../src/model/model-facts.js";
import type { CallModeSupport, ProviderDef, Ready, SignInChoice } from "../../src/model/providers/provider.js";
import type { SetupChoice } from "../../src/model/setup.js";
import { configWithKeys } from "../model/fake-providers.js";

const READY: Ready = { ok: true };
const RUNNER = endTurnOnlyRunner();
const TOOLS = { supported_parameters: ["tools"], reasoning: {} };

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

const CHOICE: SetupChoice = { mode: "api-key", provider: "openai", id: "model-a", effort: "provider-default" };

interface Fake {
	providers: ProviderDef[];
	// What happened, in order: each list, each sign-in told, and the model
	// each runner was built for.
	calls: string[];
}

// openai with an API key mode and an Agent SDK mode that has a plan login,
// both ready unless given, listing the models given.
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

// Each list's warnings go to logged.
function build({ providers }: Fake, choice: SetupChoice = CHOICE, facts: FactsResult = FACTS, logged: string[] = []): ReturnType<typeof buildSetup> {
	const config = configWithKeys({});
	const lists = modelLists({ config, providers, facts: () => Promise.resolve(facts), logger: { warn: (_event, text) => logged.push(text) }, now: () => new Date() });

	return buildSetup(config, providers, lists.read, choice);
}

describe("a setup that can play", () => {
	test("takes its price from the provider's list and builds the runner for its model", async () => {
		const providers = fake();

		expect(await build(providers)).toEqual({
			ok: true,
			setup: { model: { ...CHOICE, price: { input: 3, output: 15, cacheRead: -1, cacheWrite: -1 } }, mode: "api-key", runner: RUNNER },
			warnings: [],
		});
		expect(providers.calls).toEqual(["list", "runner model-a"]);
	});

	test("keeps the model's warning, and leaves the list's to the list", async () => {
		const logged: string[] = [];
		const built = await build(fake(), { ...CHOICE, id: "model-b" }, { ok: false, error: "OpenRouter is down" }, logged);

		expect(built.ok && built.setup.model.price).toEqual({ input: -1, output: -1, cacheRead: -1, cacheWrite: -1 });
		expect(built.warnings).toEqual([]);
		expect(logged).toEqual(["OpenRouter is down, so the list holds every model openai has, with no prices"]);
		expect((await build(fake(), { ...CHOICE, id: "model-b" })).warnings).toEqual(["OpenRouter lists no price for model-b, so the log shows no cost. Set model.price in the config file to see it"]);
	});

	test("tells the plan login the sign-in it names before the list, or the plan when it names none", async () => {
		const named = fake();
		const unnamed = fake();
		const sdk: SetupChoice = { ...CHOICE, mode: "agent-sdk" };

		await build(named, { ...sdk, signIn: "api-key" });
		await build(unnamed, sdk);

		expect(named.calls).toEqual(["sign-in api-key", "list", "runner model-a"]);
		expect(unnamed.calls[0]).toBe("sign-in plan");
	});
});

describe("a setup that can't play", () => {
	test("with a provider that isn't ready fetches nothing", async () => {
		const providers = fake({ ready: { ok: false, reason: "No API key" } });

		expect(await build(providers)).toEqual({ ok: false, errors: ["No API key"], problems: { provider: "No API key" }, warnings: [] });
		expect(providers.calls).toEqual([]);
	});

	test("with no provider fetches nothing", async () => {
		const providers = fake();

		expect(await build(providers, { ...CHOICE, provider: "" })).toMatchObject({ ok: false, problems: { provider: "No provider is picked" } });
		expect(providers.calls).toEqual([]);
	});

	test("names the model the list doesn't hold, and the effort the model doesn't have", async () => {
		expect(await build(fake(), { ...CHOICE, id: "model-z" })).toEqual({ ok: false, errors: ["openai lists no model model-z that calls tools"], problems: { id: "openai lists no model model-z that calls tools" }, warnings: [] });
		expect(await build(fake(), { ...CHOICE, effort: "high" })).toMatchObject({ ok: false, problems: { effort: "model-a has no high effort" } });
	});

	test("names a list that fails on the model", async () => {
		const built = await build(fake({ list: { ok: false, error: "openai answered with 401" } }));

		expect(built).toEqual({ ok: false, errors: ["openai answered with 401"], problems: { id: "openai answered with 401" }, warnings: [] });
	});

	test("gives the reason a runner can't be built", async () => {
		expect(await build(fake({ built: false }))).toEqual({ ok: false, errors: ["The runner couldn't start"], problems: {}, warnings: [] });
	});
});
