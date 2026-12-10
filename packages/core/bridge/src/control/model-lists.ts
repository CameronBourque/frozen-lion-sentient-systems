// Reads each provider's model list for the menus, the window's form, and the
// setup they apply, and keeps it for a while, so a pick fetches it once.
// docs/design/core/bridge-window/control/setup.md#model-lists has the design.

import type { Config } from "../config.js";
import type { Logger } from "../log.js";
import type { FactsResult } from "../model/model-facts.js";
import type { ProviderDef } from "../model/providers/provider.js";
import { type ListedFor, type ModelList, type ModelOptions, modelOptions } from "../model/setup.js";

// Long enough for a menu or a form left open while the user decides.
const KEPT_FOR_MS = 5 * 60 * 1000;

export interface ModelListsContext {
	config: Config;
	providers: ProviderDef[];
	facts: () => Promise<FactsResult>;
	logger: Pick<Logger, "warn">;
	now: () => Date;
}

// read is the ModelList that the front ends and the setup share. forget drops
// every kept list, for a change that can change what a list holds, such as a
// sign-in.
export interface ModelLists {
	read: ModelList;
	forget: () => void;
}

// A mode with no plan login has no sign-in, so its lists all share one key.
function keyFor({ mode, provider, signIn }: ListedFor): string {
	return `${mode} ${provider} ${signIn ?? "plan"}`;
}

// Only a list that loaded is kept, so a failed one is fetched again on the
// next read. A fetch logs its warnings once, and a kept list gives them again
// with no new log line.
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
