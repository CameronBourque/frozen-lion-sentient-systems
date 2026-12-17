// Saved setup at launch: docs/design/core/bridge-window/launch.md#saved-setup

import type { Config } from "../config.js";
import type { Logger } from "../log.js";
import type { Control } from "./control.js";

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
				// Let the other listeners get the status that chose the agent.
				queueMicrotask(() => void apply().then(resolve));
			}
		});
	});
}
