// Sets up the agents as the bridge launches, by its flags and whether a
// terminal can ask. docs/design/core/picker/menus.md has the design.

import type { Config } from "../config.js";
import type { Logger } from "../log.js";
import type { Ask } from "../model/menu.js";
import type { FactsResult } from "../model/model-facts.js";
import { savedModelWarning } from "../model/picker.js";
import type { ProviderDef } from "../model/providers/provider.js";
import { pickSetup, pickerIo } from "./console/pick-setup.js";
import type { Control } from "./runs.js";

// ask is undefined when no terminal can ask.
export interface LaunchSetup {
	control: Pick<Control, "applySetup" | "signIn" | "status">;
	started: { config: Config; path: string; endTurnOnly: boolean };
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

// Sets up only the built-in agent. With the MCP connection, the MCP client
// plays the turns, so a model playing them too would act on the same turn and
// cost model calls. With no connection, the window chooses one and applies its
// own setups. With --end-turn-only, the control layer applies its setup as it
// is made. Returns false when the person leaves the picker, with Quit or
// Ctrl+C.
export async function setUpAtLaunch(launch: LaunchSetup): Promise<boolean> {
	const { started, ask, logger } = launch;
	const { connection } = launch.control.status();

	if (connection === "mcp") {
		logger.info("agents_off", "Agents won't play their turns, because the MCP client plays them", { reason: "mcp" });

		return true;
	}

	if (connection === "none" || started.endTurnOnly) {
		return true;
	}

	if (ask !== undefined) {
		const picked = await pickSetup(launch.control, started.config, pickerIo(ask, launch.control, launch.providers, launch.facts, logger));

		return picked === "applied";
	}

	await applySavedSetup(launch);

	return true;
}
