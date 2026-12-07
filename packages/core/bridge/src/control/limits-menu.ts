// The console's Limits menu: one row for each limit the control layer sets for
// the session, with its value, and Back.
// docs/design/core/bridge-window/console.md has the design.

import { UNSET } from "../config.js";
import type { Ask } from "../model/menu.js";
import { dollars, tokenCount } from "./amounts.js";
import type { LimitName, LimitsStatus } from "./limits.js";
import type { Control } from "./runs.js";

export interface LimitsMenuIo {
	control: Pick<Control, "status">;
	ask: Ask;
}

// A record, so a new limit fails the type check until it has a row. The menu
// lists them in this order.
const ROWS: Record<LimitName, { label: string; format: (value: number) => string }> = {
	turns: { label: "Stop after turns", format: String },
	tokensPerTurn: { label: "Tokens per turn", format: tokenCount },
	tokensPerRun: { label: "Tokens per run", format: tokenCount },
	costPerTurn: { label: "Cost per turn", format: dollars },
	costPerRun: { label: "Cost per run", format: dollars },
};

const NAMES = Object.keys(ROWS) as LimitName[];

// The values line up four spaces after the longest label.
const VALUE_COLUMN = Math.max(...NAMES.map((name) => ROWS[name].label.length)) + 4;

function limitValue(limits: LimitsStatus, name: LimitName): number {
	return name === "turns" ? limits.turns : limits.spending[name];
}

function rowLabel(limits: LimitsStatus, name: LimitName): string {
	const { label, format } = ROWS[name];
	const value = limitValue(limits, name);
	const shown = value === UNSET ? "no limit" : format(value);
	const override = limits.overrides.includes(name) ? " (set for this session)" : "";

	return `${label.padEnd(VALUE_COLUMN)}${shown}${override}`;
}

// Returns false when the user cancels with Ctrl+C, or the input closes, so the
// console can quit as Ctrl+C does anywhere else.
export async function openLimits({ control, ask }: LimitsMenuIo): Promise<boolean> {
	const limits = control.status().limits;
	const labels = [...NAMES.map((name) => rowLabel(limits, name)), "Back"];
	const row = await ask("Limits", labels, 0, NAMES.length);

	return row !== undefined;
}
