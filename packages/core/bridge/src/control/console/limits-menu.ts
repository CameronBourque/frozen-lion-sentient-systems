// The console's Limits menu: one row for each limit the control layer sets for
// the session, with its value, and Back. Choosing a row asks for its value.
// docs/design/core/bridge-window/console.md has the design.

import { UNSET } from "../../config.js";
import type { Ask, AskText } from "../../model/menu.js";
import { dollars, tokenCount } from "./amounts.js";
import { type LimitName, type LimitsStatus, type SetLimitsResult, isSessionLimit } from "../limits.js";
import type { Control } from "../runs.js";

export interface LimitsMenuIo {
	control: Pick<Control, "status" | "setLimits" | "setTurns" | "useConfigValue">;
	ask: Ask;
	askText: AskText;
}

// A record, so a new limit fails the type check until it has a row. The menu
// lists them in this order. question asks for the value, with its unit. A
// session limit counts from now, so its question says so.
const ROWS: Record<LimitName, { label: string; question: string; format: (value: number) => string }> = {
	turns: { label: "Turns per session", question: "Turns to play from now", format: String },
	tokensPerTurn: { label: "Tokens per turn", question: "Tokens per turn", format: tokenCount },
	tokensPerSession: { label: "Tokens per session", question: "Tokens to spend from now", format: tokenCount },
	costPerTurn: { label: "Cost per turn", question: "Cost per turn in US dollars", format: dollars },
	costPerSession: { label: "Cost per session", question: "US dollars to spend from now", format: dollars },
};

const NAMES = Object.keys(ROWS) as LimitName[];

// The values line up four spaces after the longest label.
const VALUE_COLUMN = Math.max(...NAMES.map((name) => ROWS[name].label.length)) + 4;

// The rows of the menu that a row with an override asks first.
const OVERRIDE_ROWS = ["New value", "Use config value", "Back"];

// A session limit shows what the session counted toward it.
function shownValue(limits: LimitsStatus, name: LimitName): string {
	const value = limits.values[name];
	const { format } = ROWS[name];

	if (value === UNSET) {
		return "no limit";
	}

	return isSessionLimit(name) ? `${format(limits.counted[name])} of ${format(value)}` : format(value);
}

function rowLabel(limits: LimitsStatus, name: LimitName): string {
	const override = limits.overrides.includes(name) ? " (set for this session)" : "";

	return `${ROWS[name].label.padEnd(VALUE_COLUMN)}${shownValue(limits, name)}${override}`;
}

// Blank is no limit. Commas and a leading $ go, so a value can be typed as the
// menu shows it. Other text becomes NaN, which the control layer refuses with
// the config file's message.
function typedValue(text: string): number {
	const trimmed = text.trim();

	return trimmed === "" ? UNSET : Number(trimmed.replaceAll(",", "").replace(/^\$/, ""));
}

function setLimit(control: LimitsMenuIo["control"], name: LimitName, value: number): SetLimitsResult {
	return name === "turns" ? control.setTurns(value) : control.setLimits({ [name]: value });
}

// The control layer names the field before each message, as the config file
// gets it. The question already names the limit, so the warning leaves the
// field out.
function warningFor(errors: string[]): string {
	return errors.map((error) => error.slice(error.indexOf(": ") + 2)).join(" ");
}

// Asks until the control layer takes the value. Returns false when the user
// cancels, and true once the value is set or the user goes back.
async function askValue({ control, askText }: LimitsMenuIo, name: LimitName): Promise<boolean> {
	const question = `${ROWS[name].question}, blank for no limit. Now ${shownValue(control.status().limits, name)}`;
	let warning: string | undefined;

	for (;;) {
		const answer = await askText(question, warning);

		if (answer === undefined || answer === "back") {
			return answer === "back";
		}

		const result = setLimit(control, name, typedValue(answer.text));

		if (result.ok) {
			return true;
		}

		warning = warningFor(result.errors);
	}
}

// A row with an override first asks whether to set a new value or remove the
// override. Returns false when the user cancels.
async function changeLimit(io: LimitsMenuIo, name: LimitName): Promise<boolean> {
	if (!io.control.status().limits.overrides.includes(name)) {
		return askValue(io, name);
	}

	const row = await io.ask(ROWS[name].label, OVERRIDE_ROWS, 0, OVERRIDE_ROWS.length - 1);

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
// as Ctrl+C does anywhere else.
export async function openLimits(io: LimitsMenuIo): Promise<boolean> {
	let start = 0;

	for (;;) {
		const limits = io.control.status().limits;
		const row = await io.ask("Limits", [...NAMES.map((name) => rowLabel(limits, name)), "Back"], start, NAMES.length);

		if (row === undefined || row === NAMES.length) {
			return row !== undefined;
		}

		if (!await changeLimit(io, NAMES[row])) {
			return false;
		}

		start = row;
	}
}
