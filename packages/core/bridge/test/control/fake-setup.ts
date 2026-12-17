// Tests: docs/design/core/bridge-window/control/setup.md

import { endTurnOnlyRunner } from "../../src/agents/runners/end-turn-only-runner.js";
import type { AgentRunner } from "../../src/agents/runners/shared.js";
import { type Config, NO_PRICE } from "../../src/config.js";
import { sessionLimits } from "../../src/control/limits.js";
import { modelLists } from "../../src/control/model-lists.js";
import type { SessionStore } from "../../src/control/session-store.js";
import type { SetupContext } from "../../src/control/setup.js";
import { Logger } from "../../src/log.js";
import type { FactsResult } from "../../src/model/model-facts.js";
import type { SecretResult } from "../../src/model/providers/mode.js";
import type { CallModeSupport, ProviderDef, SignIn } from "../../src/model/providers/provider.js";
import type { SetupChoice } from "../../src/model/setup.js";
import { settingsStore } from "../../src/settings.js";
import { configWithKeys, realProviders } from "../model/fake-providers.js";
import { fakeStore } from "./fake-store.js";

export const CHOICE: SetupChoice = { mode: "api-key", provider: "openai", id: "model-a", effort: "provider-default" };

export const NO_FACTS = (): Promise<FactsResult> => Promise.resolve({ ok: true, facts: {} });

// OpenAI's API key mode is always ready and lists model-a.
export function readyOpenAi(runner: AgentRunner = endTurnOnlyRunner()): ProviderDef[] {
	return realProviders().map(({ name, modes }) => ({
		name,
		modes: { "api-key": { ...modes["api-key"] as CallModeSupport, ready: () => ({ ok: true }), listModels: () => Promise.resolve({ ok: true, models: [{ id: "model-a", name: "model-a", efforts: ["provider-default", "low"] }] }), runner: () => ({ ok: true, runner }) } },
	}));
}

export function pickedConfig(): Config {
	return { ...configWithKeys({ openai: { apiKey: "key" } }), model: { mode: "api-key", provider: "openai", id: "model-a", effort: "", price: NO_PRICE } };
}

// The plan sign-in answers once the test does.
export function withPlanSignIn(result: SecretResult): { providers: ProviderDef[]; runs: () => number; keeps: boolean[]; answer: () => void } {
	const keeps: boolean[] = [];
	let runs = 0;
	let answer: () => void = () => undefined;
	const answered = new Promise<void>((resolve) => {
		answer = resolve;
	});
	const signIn: SignIn = {
		label: "Continue with ChatGPT",
		run: async () => {
			runs += 1;
			await answered;

			return result;
		},
		setKeep: (keep) => keeps.push(keep),
	};

	return { providers: withSignIn(signIn), runs: () => runs, keeps, answer: () => answer() };
}

// readyOpenAi, with this sign-in on OpenAI's subscription mode.
export function withSignIn(signIn: SignIn): ProviderDef[] {
	const plan = realProviders().find(({ name }) => name === "openai")?.modes.subscription as CallModeSupport;

	return readyOpenAi().map((provider) => provider.name === "openai" ? { ...provider, modes: { ...provider.modes, subscription: { ...plan, signIn } } } : provider);
}

// The providers given, with each list call of OpenAI's API key mode counted.
export function countingLists(given: ProviderDef[]): { providers: ProviderDef[]; lists: () => number } {
	let lists = 0;
	const providers = given.map((provider) => {
		const apiKey = provider.modes["api-key"] as CallModeSupport;

		return provider.name === "openai" ? { ...provider, modes: { ...provider.modes, "api-key": { ...apiKey, listModels: (config: Config) => {
			lists += 1;

			return apiKey.listModels(config);
		} } } } : provider;
	});

	return { providers, lists: () => lists };
}

interface SetupOptions {
	path: string;
	config?: Config;
	providers?: ProviderDef[];
	facts?: () => Promise<FactsResult>;
	store?: SessionStore;
}

// A ready store, a quiet logger, and settings that warn to it.
export function setupContext({ path, config = configWithKeys({}), providers = readyOpenAi(), facts = NO_FACTS, store = fakeStore() }: SetupOptions): SetupContext {
	const logger = new Logger("error");
	const lists = modelLists({ config, providers, facts, logger, now: () => new Date("2026-12-07T12:00:00Z") });

	const settings = settingsStore(config, path, (text) => logger.warn("setting_warning", text));

	return { store, config, path, settings, providers, logger, lists, limits: sessionLimits(config.limits) };
}
