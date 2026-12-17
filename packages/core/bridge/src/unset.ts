// Imports nothing, for the page: docs/design/agents/turn-loop/stopping.md

// A number, not a blank string, so a user who quotes a number gets an error.
export const UNSET = -1;

// A spend is always at or above UNSET.
export function reachesLimit(spent: number, limit: number): boolean {
	return limit !== UNSET && spent >= limit;
}
