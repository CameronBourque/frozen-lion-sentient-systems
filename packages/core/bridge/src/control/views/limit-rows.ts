// Limit rows: docs/design/core/bridge-window/control/limits.md#limit-rows

import { UNSET } from "../../unset.js";
import { dollars, tokenCount } from "./amounts.js";
import type { LimitName, LimitsStatus } from "../limits.js";

interface LimitRow {
	label: string;
	question: string;
	format: (value: number) => string;
	rule: string;
	cost: boolean;
}

// In place of the config file's message, which says to write -1.
const COUNT_RULE = "Leave it blank for no limit, or write a whole number above 0.";
const COST_RULE = "Leave it blank for no limit, or write a dollar amount above 0.";

// A record, so a new limit fails the type check until it has a row.
const LIMIT_ROWS: Record<LimitName, LimitRow> = {
	turnsPerSession: { label: "Turns per session", question: "Turns to play from now", format: String, rule: COUNT_RULE, cost: false },
	tokensPerTurn: { label: "Tokens per turn", question: "Tokens per turn", format: tokenCount, rule: COUNT_RULE, cost: false },
	tokensPerSession: { label: "Tokens per session", question: "Tokens to spend from now", format: tokenCount, rule: COUNT_RULE, cost: false },
	costPerTurn: { label: "Cost per turn", question: "Cost per turn in US dollars", format: dollars, rule: COST_RULE, cost: true },
	costPerSession: { label: "Cost per session", question: "US dollars to spend from now", format: dollars, rule: COST_RULE, cost: true },
};

export const LIMIT_ROW_NAMES = Object.keys(LIMIT_ROWS) as LimitName[];

export const limitAppliesTo = (name: LimitName, priced: boolean): boolean => priced || !LIMIT_ROWS[name].cost;

export const limitRow = (name: LimitName): LimitRow => LIMIT_ROWS[name];

export function shownValue(limits: LimitsStatus, name: LimitName): string {
	const value = limits.values[name];
	const counted = (limits.counted as Partial<Record<LimitName, number>>)[name];
	const { format } = LIMIT_ROWS[name];

	if (value === UNSET) {
		return "no limit";
	}

	return counted === undefined ? format(value) : `${format(counted)} of ${format(value)}`;
}

export function fieldValue(limits: LimitsStatus, name: LimitName): string {
	const value = limits.values[name];
	const counted = (limits.counted as Partial<Record<LimitName, number>>)[name] ?? 0;

	return value === UNSET ? "" : LIMIT_ROWS[name].format(Math.max(0, value - counted));
}

export function typedValue(text: string): number {
	const trimmed = text.trim();

	return trimmed === "" ? UNSET : Number(trimmed.replaceAll(",", "").replace(/^\$/, ""));
}

export function limitOf(error: string): LimitName | undefined {
	const field = error.slice(0, Math.max(0, error.indexOf(": ")));

	return LIMIT_ROW_NAMES.find((name) => field === name || field.endsWith(`.${name}`));
}

export function refusalText(errors: string[]): string {
	const messages = errors.map((error) => {
		const name = limitOf(error);

		return name === undefined ? error : LIMIT_ROWS[name].rule;
	});

	return [...new Set(messages)].join(" ");
}
