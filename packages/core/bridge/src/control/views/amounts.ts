// Amounts: docs/design/core/bridge-window/control/status-summary.md

import type { SessionLimit } from "../limits.js";

export const tokenCount = (count: number): string => count.toLocaleString("en-US");

export const dollars = (cost: number): string => `$${cost.toFixed(2)}`;

export const SESSION_AMOUNTS: Record<SessionLimit, (value: number) => string> = {
	turnsPerSession: String,
	tokensPerSession: tokenCount,
	costPerSession: dollars,
};

export const SESSION_UNITS: Record<SessionLimit, string> = {
	turnsPerSession: " turns",
	tokensPerSession: " tokens",
	costPerSession: "",
};
