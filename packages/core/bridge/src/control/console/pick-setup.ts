// Picks and applies a setup: docs/design/core/picker/menus.md

import type { Config } from "../../config.js";
import type { Logger } from "../../log.js";
import type { Ask, AskText } from "../../model/menu.js";
import { type PickOptions, type PickerIo, pickModel } from "../../model/picker.js";
import type { ProviderDef } from "../../model/providers/provider.js";
import { ended } from "../commands/command.js";
import type { Control } from "../control.js";

export type PickOutcome = "applied" | "cancelled" | "interrupted";

export function pickerIo(asks: { ask: Ask; askText: AskText }, control: Pick<Control, "call" | "read">, providers: ProviderDef[], logger: Logger): PickerIo {
	return {
		...asks,
		providers,
		listModels: (listed) => control.read("models", listed),
		signIn: (provider) => ended(control.call("sign-in", { provider })),
		setKeepSignIn: (keep) => void control.call("keep-sign-in", { keep }),
		setApiKey: (provider, key) => control.call("api-key", { provider, key }),
		warn: (text) => logger.warn("model_warning", text),
		debug: (event, text) => logger.debug(event, text),
	};
}

export async function pickSetup(control: Pick<Control, "call">, config: Config, io: PickerIo, options: Partial<PickOptions> = {}): Promise<PickOutcome> {
	for (;;) {
		const picked = await pickModel(config, io, options);

		if (picked.result === "cancelled" || picked.result === "interrupted") {
			return picked.result;
		}

		const { choice } = picked;
		const applied = await control.call("setup", { ...choice, save: picked.result === "picked" });

		if (applied.ok) {
			return "applied";
		}

		io.warn(`${choice.provider} ${choice.id} can't play, so pick again: ${applied.errors.join(". ")}`);
	}
}
