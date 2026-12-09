// Chooses the model when the bridge starts: the picker in a terminal, or the
// saved model without one. docs/design/core/picker.md has the design.

import type { Config, ModelSetting } from "../config.js";
import { saveModel } from "../load-config.js";
import type { Logger } from "../log.js";
import { type PickerIo, pickModel, savedModelWarning } from "./picker.js";
import { type RunMode, runModeLabel } from "./providers/provider.js";

// With no ask, there is no terminal to ask in.
export interface ChooseIo {
	ask?: PickerIo["ask"];
	providers: PickerIo["providers"];
	facts: PickerIo["facts"];
}

export type Chosen =
	| { result: "play"; mode: RunMode }
	| { result: "cant-play"; reason: string }
	| { result: "cancelled" };

export function logChosen(logger: Logger, model: ModelSetting, mode: RunMode): void {
	const { provider, id, effort } = model;

	logger.info("model_chosen", `Agents use ${provider} ${id} in ${runModeLabel(mode)} mode, with ${effort === "" ? "the provider's default" : effort} effort`, { mode, provider, id, effort });
}

// Sets config.model to the choice, saves a new one, and logs the model agents
// use. Without a terminal, the saved model plays only in its own run mode, so
// a plan model never falls back to a paid API key.
export async function chooseModel(config: Config, file: string, logger: Logger, { ask, providers, facts }: ChooseIo): Promise<Chosen> {
	if (ask === undefined) {
		const reason = savedModelWarning(config, file, providers);

		if (reason !== undefined) {
			return { result: "cant-play", reason };
		}

		logChosen(logger, config.model, config.model.mode);

		return { result: "play", mode: config.model.mode };
	}

	const picked = await pickModel(config, { ask, providers, facts, warn: (text) => logger.warn("model_warning", text), debug: (event, text) => logger.debug(event, text) });

	if (picked.result === "cancelled") {
		return picked;
	}

	// A kept model may differ from the saved one in its price.
	config.model = picked.model;

	if (picked.result === "picked") {
		const saveError = saveModel(file, picked.model);

		if (saveError !== undefined) {
			logger.warn("model_warning", saveError);
		}
	}

	// The picker returns only a model that can play in its mode.
	logChosen(logger, config.model, picked.mode);

	return { result: "play", mode: picked.mode };
}
