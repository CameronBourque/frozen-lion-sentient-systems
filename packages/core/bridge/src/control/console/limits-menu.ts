// Limits menu: docs/design/core/bridge-window/console/limits-menu.md

import type { Ask, AskText } from "../../model/menu.js";
import { LIMIT_ROW_NAMES, limitAppliesTo, limitRow, refusalText, shownValue, typedValue } from "../views/limit-rows.js";
import type { LimitName, LimitsStatus } from "../limits.js";
import type { Control } from "../control.js";

export interface LimitsMenuIo {
	control: Pick<Control, "status" | "call">;
	ask: Ask;
	askText: AskText;
}

const VALUE_COLUMN = Math.max(...LIMIT_ROW_NAMES.map((name) => limitRow(name).label.length)) + 4;

const OVERRIDE_ROWS = ["New value", "Use config value", "Back"];

function rowLabel(limits: LimitsStatus, name: LimitName): string {
	const override = limits.overrides.includes(name) ? " (set for this session)" : "";

	return `${limitRow(name).label.padEnd(VALUE_COLUMN)}${shownValue(limits, name)}${override}`;
}

const SAVE_ROWS = ["This session only", "Save to the config file", "Back"];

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

		const result = await control.call("limits", { [name]: typedValue(answer.text), save });

		if (result.ok) {
			return true;
		}

		warning = refusalText(result.errors);
	}
}

async function changeLimit(io: LimitsMenuIo, name: LimitName): Promise<boolean> {
	if (!io.control.status().limits.overrides.includes(name)) {
		return askValue(io, name);
	}

	const row = await io.ask(limitRow(name).label, OVERRIDE_ROWS, 0, OVERRIDE_ROWS.length - 1);

	if (row === 0) {
		return askValue(io, name);
	}

	if (row === 1) {
		await io.control.call("use-config-value", { name });
	}

	return row !== undefined;
}

// false on Ctrl+C or a closed input, so the console quits.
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
