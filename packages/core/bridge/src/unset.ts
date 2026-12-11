// The value that means a number setting is unset, and the limit check that
// reads it. It imports nothing, so the bridge window's page can bundle it.
// docs/design/agents/turn-loop/stopping.md has the limits.

// A number setting with this value is unset: no price, or no limit. A number,
// not a blank string, so a user who quotes a number gets an error.
export const UNSET = -1;

// Every limit check goes through here, since a spend is always at or above
// UNSET.
export function reachesLimit(spent: number, limit: number): boolean {
	return limit !== UNSET && spent >= limit;
}
