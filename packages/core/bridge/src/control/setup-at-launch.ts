// Sets up the agents as the bridge launches, by its flags and whether a
// terminal can ask. docs/design/core/picker.md has the design.

import type { Config } from "../config.js";
import type { Logger } from "../log.js";
import type { Ask } from "../model/menu.js";
import type { FactsResult } from "../model/model-facts.js";
import { savedModelWarning } from "../model/picker.js";
import type { ProviderDef } from "../model/providers/provider.js";
import { pickSetup } from "./console/pick-setup.js";
import type { Control } from "./runs.js";

// ask is undefined when no terminal can ask.
export interface LaunchSetup {
	control: Pick<Control, "applySetup">;
	started: { config: Config; path: string; mcp: boolean; endTurnOnly: boolean; window: boolean };
	ask: Ask | undefined;
	providers: ProviderDef[];
	facts: () => Promise<FactsResult>;
	logger: Logger;
}

// Without a terminal, the saved model plays only in its own run mode, so a
// plan model never falls back to a paid API key.
async function applySavedSetup({ control, started: { config, path }, providers, logger }: LaunchSetup): Promise<void> {
	const { mode, provider, id, effort } = config.model;
	const warning = savedModelWarning(config, path, providers);
	const applied = warning === undefined ? await control.applySetup({ mode, provider, id, effort }, { save: false }) : { ok: false as const, errors: [warning] };

	if (!applied.ok) {
		const reason = applied.errors.join(". ");

		logger.warn("agents_off", `Agents won't play their turns: ${reason}`, { reason });
	}
}

// With --end-turn-only, the control layer applies its setup as it is made.
// With --mcp, the MCP client plays the turns, so a model playing them too
// would act on the same turn and cost model calls. The window applies its own
// setups. Returns false when the person leaves the picker, with Quit or
// Ctrl+C.
export async function setUpAtLaunch(launch: LaunchSetup): Promise<boolean> {
	const { started, ask, logger } = launch;

	if (started.mcp) {
		logger.info("agents_off", "Agents won't play their turns, because the MCP client plays them with --mcp", { reason: "mcp" });

		return true;
	}

	if (started.endTurnOnly || started.window) {
		return true;
	}

	if (ask !== undefined) {
		const picked = await pickSetup(launch.control, started.config, { ask, providers: launch.providers, facts: launch.facts, warn: (text) => logger.warn("model_warning", text), debug: (event, text) => logger.debug(event, text) });

		return picked === "applied";
	}

	await applySavedSetup(launch);

	return true;
}
