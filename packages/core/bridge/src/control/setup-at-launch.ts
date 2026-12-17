// Applies the config file's saved setup as the bridge launches, in both front
// ends. docs/design/core/bridge-window/launch.md has the design.

import type { Config } from "../config.js";
import type { Logger } from "../log.js";
import type { Control } from "./runs.js";

// It applies the saved setup, unsaved, since it is the file's already, so Start
// acts at once: at the launch when the front end opens on the built-in agent,
// or else at the Main menu's first choice of it. Only once, since a switch
// keeps the applied setup. With no model saved, it applies nothing, and the
// setup form or the picker sets one up. A refusal warns and leaves the bridge
// idle, for the form or the picker to fix. Resolves once the setup is applied
// or refused, or at once with nothing saved.
export function applySavedSetup(control: Pick<Control, "status" | "onStatus" | "applySetup">, config: Config, logger: Logger): Promise<void> {
	const { mode, provider, id, effort } = config.model;

	if (provider === "") {
		return Promise.resolve();
	}

	const apply = async (): Promise<void> => {
		const applied = await control.applySetup({ mode, provider, id, effort }, { save: false });

		if (!applied.ok) {
			logger.warn("saved_setup_failed", `The saved setup wasn't applied, so no run can start until the setup form or the picker sets one up: ${applied.errors.join("; ")}`);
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
