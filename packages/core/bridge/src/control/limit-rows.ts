// Each limit as the window and the console show it and read it. It imports
// only modules that import nothing, so the bridge window's page can bundle it.
// docs/design/core/bridge-window/control/limits.md has the design.

import { UNSET } from "../unset.js";
import { dollars, tokenCount } from "./amounts.js";
import type { LimitName, LimitsStatus } from "./limits.js";

interface LimitRow {
	label: string;
	question: string;
	format: (value: number) => string;
}

// A record, so a new limit fails the type check until it has a row. The
// front ends list them in this order. question asks for the value, with its
// unit. A session limit counts from now, so its question says so.
const LIMIT_ROWS: Record<LimitName, LimitRow> = {
	turnsPerSession: { label: "Turns per session", question: "Turns to play from now", format: String },
	tokensPerTurn: { label: "Tokens per turn", question: "Tokens per turn", format: tokenCount },
	tokensPerSession: { label: "Tokens per session", question: "Tokens to spend from now", format: tokenCount },
	costPerTurn: { label: "Cost per turn", question: "Cost per turn in US dollars", format: dollars },
	costPerSession: { label: "Cost per session", question: "US dollars to spend from now", format: dollars },
};

export const LIMIT_ROW_NAMES = Object.keys(LIMIT_ROWS) as LimitName[];

export const limitRow = (name: LimitName): LimitRow => LIMIT_ROWS[name];

// A session limit shows what the session counted toward it. The status counts
// only the session limits, so it says which ones they are.
export function shownValue(limits: LimitsStatus, name: LimitName): string {
	const value = limits.values[name];
	const counted = (limits.counted as Partial<Record<LimitName, number>>)[name];
	const { format } = LIMIT_ROWS[name];

	if (value === UNSET) {
		return "no limit";
	}

	return counted === undefined ? format(value) : `${format(counted)} of ${format(value)}`;
}

// The text a field for the limit starts with: what is left of a session
// limit, a turn limit's value, or blank for no limit. Typed back unchanged,
// it sets the limit that applies now, since a session limit counts from when
// it is set.
export function fieldValue(limits: LimitsStatus, name: LimitName): string {
	const value = limits.values[name];
	const counted = (limits.counted as Partial<Record<LimitName, number>>)[name] ?? 0;

	return value === UNSET ? "" : LIMIT_ROWS[name].format(Math.max(0, value - counted));
}

// Blank is no limit. Commas and a leading $ go, so a value can be typed as the
// front ends show it. Other text becomes NaN, which the control layer refuses
// with the config file's message.
export function typedValue(text: string): number {
	const trimmed = text.trim();

	return trimmed === "" ? UNSET : Number(trimmed.replaceAll(",", "").replace(/^\$/, ""));
}

// The control layer names the field before each message, as the config file
// gets it. A front end that already names the limit leaves the field out.
export const withoutField = (error: string): string => error.slice(error.indexOf(": ") + 2);
