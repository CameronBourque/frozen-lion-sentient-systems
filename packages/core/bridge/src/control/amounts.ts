// How the front ends write a count of tokens and a cost, so the console's
// status lines, its Limits menu, and the bridge window show them the same way.
// It imports only types, so the bridge window's page can bundle it.

import type { SessionLimit } from "./limits.js";

export const tokenCount = (count: number): string => count.toLocaleString("en-US");

export const dollars = (cost: number): string => `$${cost.toFixed(2)}`;

// What each session limit counts in, for the count and the limit alike.
export const SESSION_AMOUNTS: Record<SessionLimit, (value: number) => string> = {
	turnsPerSession: String,
	tokensPerSession: tokenCount,
	costPerSession: dollars,
};

// The unit written after each session limit's count and limit.
export const SESSION_UNITS: Record<SessionLimit, string> = {
	turnsPerSession: " turns",
	tokensPerSession: " tokens",
	costPerSession: "",
};
