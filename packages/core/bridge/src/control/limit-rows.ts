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
	rule: string;
	cost: boolean;
}

// What a front end shows for a refused value, in place of the config file's
// message, which says to write -1 with no quotes.
const COUNT_RULE = "Leave it blank for no limit, or write a whole number above 0.";
const COST_RULE = "Leave it blank for no limit, or write a dollar amount above 0.";

// A record, so a new limit fails the type check until it has a row. The
// front ends list them in this order. question asks for the value, with its
// unit. A session limit counts from now, so its question says so. rule says
// which values the limit takes. cost marks a limit that counts dollars.
const LIMIT_ROWS: Record<LimitName, LimitRow> = {
	turnsPerSession: { label: "Turns per session", question: "Turns to play from now", format: String, rule: COUNT_RULE, cost: false },
	tokensPerTurn: { label: "Tokens per turn", question: "Tokens per turn", format: tokenCount, rule: COUNT_RULE, cost: false },
	tokensPerSession: { label: "Tokens per session", question: "Tokens to spend from now", format: tokenCount, rule: COUNT_RULE, cost: false },
	costPerTurn: { label: "Cost per turn", question: "Cost per turn in US dollars", format: dollars, rule: COST_RULE, cost: true },
	costPerSession: { label: "Cost per session", question: "US dollars to spend from now", format: dollars, rule: COST_RULE, cost: true },
};

export const LIMIT_ROW_NAMES = Object.keys(LIMIT_ROWS) as LimitName[];

// A cost limit counts only what a price gives, so it can't stop a run of a
// model with no price, or before a setup names one.
export const limitAppliesTo = (name: LimitName, priced: boolean): boolean => priced || !LIMIT_ROWS[name].cost;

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

// The limit that the control layer names before an error's message, such as
// limits.turnsPerSession, or none for an error about no one limit.
export function limitOf(error: string): LimitName | undefined {
	const field = error.slice(0, Math.max(0, error.indexOf(": ")));

	return LIMIT_ROW_NAMES.find((name) => field === name || field.endsWith(`.${name}`));
}

// A refused value gets its limit's rule, and any other error stays as the
// control layer wrote it. Each message shows once.
export function refusalText(errors: string[]): string {
	const messages = errors.map((error) => {
		const name = limitOf(error);

		return name === undefined ? error : LIMIT_ROWS[name].rule;
	});

	return [...new Set(messages)].join(" ");
}
