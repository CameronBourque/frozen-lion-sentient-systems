// Sets up the agents as the console launches in a terminal, by its flags.
// docs/design/core/picker/menus.md has the design.

import type { Config } from "../config.js";
import type { Logger } from "../log.js";
import type { Ask } from "../model/menu.js";
import type { FactsResult } from "../model/model-facts.js";
import type { ProviderDef } from "../model/providers/provider.js";
import { pickSetup, pickerIo } from "./console/pick-setup.js";
import type { Control } from "./runs.js";

export interface LaunchSetup {
	control: Pick<Control, "applySetup" | "signIn" | "status">;
	started: { config: Config; path: string; endTurnOnly: boolean };
	ask: Ask;
	providers: ProviderDef[];
	facts: () => Promise<FactsResult>;
	logger: Logger;
}

// Sets up only the built-in agent. With the MCP connection, the MCP client
// plays the turns, so a model playing them too would act on the same turn and
// cost model calls. With no connection, the Main menu chooses one first. With
// --end-turn-only, the control layer applies its setup as it is made. Returns
// false when the person leaves the picker, with Quit or Ctrl+C.
export async function setUpAtLaunch(launch: LaunchSetup): Promise<boolean> {
	const { started, logger } = launch;
	const { connection } = launch.control.status();

	if (connection === "mcp") {
		logger.info("agents_off", "Agents won't play their turns, because the MCP client plays them", { reason: "mcp" });

		return true;
	}

	if (connection === "none" || started.endTurnOnly) {
		return true;
	}

	const picked = await pickSetup(launch.control, started.config, pickerIo(launch.ask, launch.control, launch.providers, launch.facts, logger));

	return picked === "applied";
}
