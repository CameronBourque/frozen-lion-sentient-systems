// Setup calls: docs/design/core/bridge-window/control/setup.md

import type { AgentRunner } from "../agents/runners/shared.js";
import { spendWarnings } from "../agents/spend.js";
import type { Config, ModelSetting, Provider } from "../config.js";
import { saveApiKey, saveModel } from "../load-config.js";
import type { Logger } from "../log.js";
import type { ProviderDef } from "../model/providers/provider.js";
import { type RunMode, runModeLabel } from "../model/run-modes.js";
import { type ListedFor, type ModelList, type RunModeOption, type SetupChoice, type SetupProblems, type SignInOption, resolveChoice, setupOptions, signInOptions } from "../model/setup.js";
import { agentRunner } from "../model/target.js";
import type { Settings } from "../settings.js";
import type { ControlResult } from "./actions.js";
import type { SessionLimits } from "./limits.js";
import type { ModelLists } from "./model-lists.js";
import type { SessionStore } from "./session-store.js";

export interface AppliedSetup {
	model: ModelSetting;
	mode: RunMode | "end-turn-only";
	runner: AgentRunner;
}

export type SetupState = "none" | "checking" | "applied";

export type SavedSetup = Omit<ModelSetting, "price">;

export type ApplySetupResult =
	| { ok: true }
	| { ok: false; errors: string[]; problems: SetupProblems };

export interface SetupContext {
	store: SessionStore;
	config: Config;
	path: string;
	settings: Settings;
	providers: ProviderDef[];
	logger: Logger;
	lists: ModelLists;
	limits: Pick<SessionLimits, "limits">;
}

export interface SetupCalls {
	applySetup: (choice: SetupChoice, options: { save: boolean }) => Promise<ApplySetupResult>;
	setApiKey: (provider: Provider, key: string) => ControlResult;
	setupOptions: () => RunModeOption[];
	signInOptions: (picked: Pick<ListedFor, "mode" | "provider">) => Promise<SignInOption[]>;
	apiKey: (provider: Provider) => string;
	savedSetup: () => SavedSetup;
	modelOptions: ModelList;
}

type BuiltSetup =
	| { ok: true; setup: AppliedSetup; warnings: string[] }
	| { ok: false; errors: string[]; problems: SetupProblems; warnings: string[] };

async function buildSetup(config: Config, providers: ProviderDef[], list: ModelList, choice: SetupChoice): Promise<BuiltSetup> {
	const resolved = await resolveChoice(config, providers, list, choice);

	if (!resolved.ok) {
		return resolved;
	}

	const { model, warnings } = resolved;
	const built = agentRunner({ ...config, model }, model.mode, providers);

	return built.ok ? { ok: true, setup: { model, mode: model.mode, runner: built.runner }, warnings } : { ok: false, errors: [built.error], problems: {}, warnings };
}

// checkSetup refuses a setup with no effort.
function logChosen(logger: Logger, { mode, provider, id, effort }: ModelSetting): void {
	logger.info("model_chosen", `Agents use ${provider} ${id} in ${runModeLabel(mode)} mode, with ${effort} effort`, { mode, provider, id, effort });
}

export function setupCalls({ store, config, path, providers, logger, lists, limits }: SetupContext): SetupCalls {
	const heldKeys = new Map<Provider, string>();

	const saveHeldKey = (provider: Provider, key: string): void => {
		const error = saveApiKey(path, provider, key);

		if (error === undefined) {
			heldKeys.delete(provider);
		} else {
			logger.warn("api_key_warning", error);
		}
	};

	const saveSetup = (model: ModelSetting): void => {
		const error = saveModel(path, model);

		if (error === undefined) {
			config.model = model;
		} else {
			logger.warn("model_warning", error);
		}

		// checkSetup refuses a setup with no provider.
		const provider = model.provider as Provider;
		const held = heldKeys.get(provider);

		if (held !== undefined) {
			saveHeldKey(provider, held);
		}
	};

	const setApiKey = (provider: Provider, key: string): ControlResult => {
		const action = store.status().actions.setup;
		const trimmed = key.trim();

		if (!action.acts) {
			return { ok: false, errors: [action.reason] };
		}

		if (trimmed === "") {
			return { ok: false, errors: [`The API key for ${provider} is empty`] };
		}

		config.providers = { ...config.providers, [provider]: { ...config.providers[provider], apiKey: trimmed } };
		heldKeys.set(provider, trimmed);
		lists.forget();
		logger.info("api_key_set", `Holding an API key for ${provider}. A saved setup with ${provider} writes it to the config file`, { provider });

		return { ok: true };
	};

	const applySetup = async (choice: SetupChoice, { save }: { save: boolean }): Promise<ApplySetupResult> => {
		const before = store.status().actions.setup;

		if (!before.acts) {
			return { ok: false, errors: [before.reason], problems: {} };
		}

		store.set({ checking: true });

		const built = await buildSetup(config, providers, lists.read, choice);

		built.warnings.forEach((warning) => logger.warn("model_warning", warning));

		if (!built.ok) {
			store.set({ checking: false });

			return { ok: false, errors: built.errors, problems: built.problems };
		}

		const after = store.status({ checking: false }).actions.setup;

		if (!after.acts) {
			store.set({ checking: false });

			return { ok: false, errors: [after.reason], problems: {} };
		}

		if (save) {
			saveSetup(built.setup.model);
		}

		logChosen(logger, built.setup.model);
		spendWarnings(limits.limits(), built.setup.model.price).forEach((warning) => logger.warn("spend_warning", warning));
		store.set({ checking: false, applied: built.setup });

		return { ok: true };
	};

	return {
		applySetup,
		setApiKey,
		setupOptions: () => setupOptions(config, providers),
		signInOptions: ({ mode, provider }) => signInOptions(config, providers, mode, provider),
		apiKey: (provider) => config.providers[provider]?.apiKey ?? "",
		savedSetup: () => {
			const { mode, provider, id, effort } = config.model;

			return { mode, provider, id, effort };
		},
		modelOptions: lists.read,
	};
}
