// The console's Limits menu: one row for each limit the control layer sets for
// the session, with its value, and Back. Choosing a row asks for its value.
// docs/design/core/bridge-window/console/limits-menu.md has the design.

import type { Ask, AskText } from "../../model/menu.js";
import { LIMIT_ROW_NAMES, limitAppliesTo, limitRow, refusalText, shownValue, typedValue } from "../limit-rows.js";
import type { LimitName, LimitsStatus } from "../limits.js";
import type { Control } from "../runs.js";

export interface LimitsMenuIo {
	control: Pick<Control, "status" | "setLimits" | "useConfigValue">;
	ask: Ask;
	askText: AskText;
}

// The values line up four spaces after the longest label.
const VALUE_COLUMN = Math.max(...LIMIT_ROW_NAMES.map((name) => limitRow(name).label.length)) + 4;

// The rows of the menu that a row with an override asks first.
const OVERRIDE_ROWS = ["New value", "Use config value", "Back"];

function rowLabel(limits: LimitsStatus, name: LimitName): string {
	const override = limits.overrides.includes(name) ? " (set for this session)" : "";

	return `${limitRow(name).label.padEnd(VALUE_COLUMN)}${shownValue(limits, name)}${override}`;
}

// The rows of the question that asks how long a new value holds.
const SAVE_ROWS = ["This session only", "Save to the config file", "Back"];

// Asks until the control layer takes the value, and asks once whether to save
// it. Returns false when the user cancels, and true once the value is set or
// the user goes back.
async function askValue({ control, ask, askText }: LimitsMenuIo, name: LimitName): Promise<boolean> {
	const question = `${limitRow(name).question}, blank for no limit. Now ${shownValue(control.status().limits, name)}`;
	let warning: string | undefined;
	let save: boolean | undefined;

	for (;;) {
		const answer = await askText(question, { warning });

		if (answer === undefined || answer === "back") {
			return answer === "back";
		}

		if (save === undefined) {
			const row = await ask(limitRow(name).label, SAVE_ROWS, 0, SAVE_ROWS.length - 1);

			if (row === undefined || row === SAVE_ROWS.length - 1) {
				return row !== undefined;
			}

			save = row === 1;
		}

		const result = control.setLimits({ [name]: typedValue(answer.text) }, { save });

		if (result.ok) {
			return true;
		}

		warning = refusalText(result.errors);
	}
}

// A row with an override first asks whether to set a new value or remove the
// override. Returns false when the user cancels.
async function changeLimit(io: LimitsMenuIo, name: LimitName): Promise<boolean> {
	if (!io.control.status().limits.overrides.includes(name)) {
		return askValue(io, name);
	}

	const row = await io.ask(limitRow(name).label, OVERRIDE_ROWS, 0, OVERRIDE_ROWS.length - 1);

	if (row === 0) {
		return askValue(io, name);
	}

	if (row === 1) {
		io.control.useConfigValue(name);
	}

	return row !== undefined;
}

// Shows the menu again on the row last chosen, until Back. Returns false when
// the user cancels with Ctrl+C, or the input closes, so the console can quit
// as Ctrl+C does anywhere else. The cost limits show only while the applied
// model has a price.
export async function openLimits(io: LimitsMenuIo): Promise<boolean> {
	let start = 0;

	for (;;) {
		const { limits, model } = io.control.status();
		const names = LIMIT_ROW_NAMES.filter((name) => limitAppliesTo(name, model?.priced ?? false));
		const row = await io.ask("Limits", [...names.map((name) => rowLabel(limits, name)), "Back"], Math.min(start, names.length), names.length);

		if (row === undefined || row === names.length) {
			return row !== undefined;
		}

		if (!await changeLimit(io, names[row])) {
			return false;
		}

		start = row;
	}
}
