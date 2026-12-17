// Model lists: docs/design/core/bridge-window/control/setup.md#model-lists

import type { Config } from "../config.js";
import type { Logger } from "../log.js";
import type { FactsResult } from "../model/model-facts.js";
import type { ProviderDef } from "../model/providers/provider.js";
import { type ListedFor, type ModelList, type ModelOptions, modelOptions } from "../model/setup.js";

const KEPT_FOR_MS = 5 * 60 * 1000;

export interface ModelListsContext {
	config: Config;
	providers: ProviderDef[];
	facts: () => Promise<FactsResult>;
	logger: Pick<Logger, "warn">;
	now: () => Date;
}

export interface ModelLists {
	read: ModelList;
	forget: () => void;
}

// A mode with no plan login has no sign-in, so its lists share a key.
function keyFor({ mode, provider, signIn }: ListedFor): string {
	return `${mode} ${provider} ${signIn ?? "plan"}`;
}

export function modelLists({ config, providers, facts, logger, now }: ModelListsContext): ModelLists {
	const kept = new Map<string, { listed: ModelOptions; at: number }>();

	const read: ModelList = async (listed) => {
		const { mode, provider, signIn } = listed;

		providers.find(({ name }) => name === provider)?.modes[mode]?.planLogin?.use(signIn ?? "plan");

		const key = keyFor(listed);
		const held = kept.get(key);

		if (held !== undefined && now().getTime() - held.at < KEPT_FOR_MS) {
			return held.listed;
		}

		const fetched = await modelOptions(config, providers, mode, provider, facts);

		fetched.warnings.forEach((warning) => logger.warn("model_warning", warning));

		if (fetched.ok) {
			kept.set(key, { listed: fetched, at: now().getTime() });
		} else {
			kept.delete(key);
		}

		return fetched;
	};

	return { read, forget: () => kept.clear() };
}
