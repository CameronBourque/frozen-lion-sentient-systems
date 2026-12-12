// Sets up the agents as the bridge launches, by its flags: the console's
// picker, or the config file's saved setup for the bridge window.
// docs/design/core/picker/menus.md and bridge-window/launch.md have it.

import type { Config } from "../config.js";
import type { Logger } from "../log.js";
import type { Ask } from "../model/menu.js";
import type { ProviderDef } from "../model/providers/provider.js";
import { pickSetup, pickerIo } from "./console/pick-setup.js";
import type { Control } from "./runs.js";

export interface LaunchSetup {
	control: Pick<Control, "applySetup" | "signIn" | "modelOptions" | "status">;
	started: { config: Config; path: string; endTurnOnly: boolean };
	ask: Ask;
	providers: ProviderDef[];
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

	const picked = await pickSetup(launch.control, started.config, pickerIo(launch.ask, launch.control, launch.providers, logger));

	return picked === "applied";
}

// For --saved-setup, which debug builds of the app pass until the bridge
// window has its Main menu and setup form. Once the window is attached, it
// chooses the built-in agent and applies the saved setup, unsaved, since it
// is the file's already. A refusal warns and leaves the bridge idle.
export async function applySavedSetup(control: Pick<Control, "connect" | "applySetup">, config: Config, logger: Logger): Promise<void> {
	const connected = control.connect("agent");
	const { mode, provider, id, effort } = config.model;
	const applied = connected.ok ? await control.applySetup({ mode, provider, id, effort }, { save: false }) : connected;

	if (!applied.ok) {
		logger.warn("saved_setup_failed", `The saved setup wasn't applied, so no run can start. Fix the model in the config file and launch again: ${applied.errors.join("; ")}`);
	}
}
