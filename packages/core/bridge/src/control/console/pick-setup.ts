// Picks a setup with the picker's menus and applies it, so a console start
// plays it. docs/design/core/picker.md has the design.

import type { Config } from "../../config.js";
import { type PickerIo, pickModel } from "../../model/picker.js";
import type { Control } from "../runs.js";

// A new pick is saved, and a kept one isn't. A choice that can't play warns
// with the reasons, and the picker asks again. Returns false when the person
// quits the picker.
export async function pickSetup(control: Pick<Control, "applySetup">, config: Config, io: PickerIo): Promise<boolean> {
	for (;;) {
		const picked = await pickModel(config, io);

		if (picked.result === "cancelled") {
			return false;
		}

		const { choice } = picked;
		const applied = await control.applySetup(choice, { save: picked.result === "picked" });

		if (applied.ok) {
			return true;
		}

		io.warn(`${choice.provider} ${choice.id} can't play, so pick again: ${applied.errors.join(". ")}`);
	}
}
