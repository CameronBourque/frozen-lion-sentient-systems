// Picks a setup with the picker's menus and applies it, at launch and from
// the console. docs/design/core/picker/menus.md has the design.

import type { Config } from "../../config.js";
import type { Logger } from "../../log.js";
import type { Ask } from "../../model/menu.js";
import type { FactsResult } from "../../model/model-facts.js";
import { type PickOptions, type PickerIo, pickModel } from "../../model/picker.js";
import type { ProviderDef } from "../../model/providers/provider.js";
import type { Control } from "../runs.js";

// How a pick ended: applied, left with Quit or Back, or Ctrl+C.
export type PickOutcome = "applied" | "cancelled" | "interrupted";

// The picker's menus in the terminal, its sign-in through the control layer,
// and its warnings in the log.
export function pickerIo(ask: Ask, control: Pick<Control, "signIn">, providers: ProviderDef[], facts: () => Promise<FactsResult>, logger: Logger): PickerIo {
	return { ask, providers, facts, signIn: control.signIn, warn: (text) => logger.warn("model_warning", text), debug: (event, text) => logger.debug(event, text) };
}

// A new pick is saved, and a kept one isn't. A choice that can't play warns
// with the reasons, and the picker asks again.
export async function pickSetup(control: Pick<Control, "applySetup">, config: Config, io: PickerIo, options: Partial<PickOptions> = {}): Promise<PickOutcome> {
	for (;;) {
		const picked = await pickModel(config, io, options);

		if (picked.result === "cancelled" || picked.result === "interrupted") {
			return picked.result;
		}

		const { choice } = picked;
		const applied = await control.applySetup(choice, { save: picked.result === "picked" });

		if (applied.ok) {
			return "applied";
		}

		io.warn(`${choice.provider} ${choice.id} can't play, so pick again: ${applied.errors.join(". ")}`);
	}
}
