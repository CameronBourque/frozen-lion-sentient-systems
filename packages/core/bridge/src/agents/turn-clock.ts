// The time a turn may take, its turnMinutes limit, kept in one place for the
// turn loop and the runners. docs/design/agents/turn-loop/stopping.md has the
// design.

import type { Limits } from "../config.js";

// The abort reason of a turn that reaches its time limit. Any other reason
// cancels the turn.
export const TIME_LIMIT: keyof Limits = "turnMinutes";

// signal aborts with TIME_LIMIT once the time is up. stop clears the timer
// when the turn ends first.
export interface TurnClock {
	signal: AbortSignal;
	remainingMs: () => number;
	stop: () => void;
}

// now reads the same clock as the rest of the turn, so a test can fix it.
export function startTurnClock(limitMs: number, now: () => Date): TurnClock {
	const controller = new AbortController();
	const startedAt = now().getTime();
	const timer = setTimeout(() => controller.abort(TIME_LIMIT), limitMs);

	return {
		signal: controller.signal,
		remainingMs: () => limitMs - (now().getTime() - startedAt),
		stop: () => clearTimeout(timer),
	};
}
