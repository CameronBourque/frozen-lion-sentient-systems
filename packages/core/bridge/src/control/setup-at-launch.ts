// Sets up the agents as the bridge launches: the console's picker, or the
// config file's saved setup for the bridge window.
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

// The bridge window's launch. It applies the saved setup, unsaved, since it is
// the file's already, so Start acts at once: at the launch when the window
// opens on the built-in agent, or else at the Main menu's first choice of it.
// Only once, since a switch keeps the applied setup. With no model saved, it
// applies nothing, and the setup form sets one up. A refusal warns and leaves
// the bridge idle, for the form to fix. Resolves once the setup is applied or
// refused, or at once with nothing saved.
export function applySavedSetup(control: Pick<Control, "status" | "onStatus" | "applySetup">, config: Config, logger: Logger): Promise<void> {
	const { mode, provider, id, effort } = config.model;

	if (provider === "") {
		return Promise.resolve();
	}

	const apply = async (): Promise<void> => {
		const applied = await control.applySetup({ mode, provider, id, effort }, { save: false });

		if (!applied.ok) {
			logger.warn("saved_setup_failed", `The saved setup wasn't applied, so no run can start until the setup form sets one up: ${applied.errors.join("; ")}`);
		}
	};

	if (control.status().connection === "agent") {
		return apply();
	}

	return new Promise((resolve) => {
		const stop = control.onStatus(({ connection }) => {
			if (connection === "agent") {
				stop();
				// The status that chose the agent is still reaching the other
				// listeners, so the setup's own status waits until it has.
				queueMicrotask(() => void apply().then(resolve));
			}
		});
	});
}
