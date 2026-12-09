// Picks a setup with the picker's menus and applies it, at launch and from
// the console. docs/design/core/picker.md has the design.

import type { Config } from "../../config.js";
import { type PickOptions, type PickerIo, pickModel } from "../../model/picker.js";
import type { Control } from "../runs.js";

// How a pick ended: applied, left with Quit or Back, or Ctrl+C.
export type PickOutcome = "applied" | "cancelled" | "interrupted";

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
