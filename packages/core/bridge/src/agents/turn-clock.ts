// The time a turn may take, its turnMinutes limit, kept in one place for the
// turn loop and the runners. It stands still while the run is paused.
// docs/design/agents/turn-loop/stopping.md has the design.

import type { Limits } from "../config.js";
import type { RunPause } from "./pause.js";

// The abort reason of a turn that reaches its time limit. Any other reason
// cancels the turn.
export const TIME_LIMIT = "turnMinutes" satisfies keyof Limits;

// signal aborts with TIME_LIMIT once the time is up. stop clears the timer
// when the turn ends first.
export interface TurnClock {
	signal: AbortSignal;
	remainingMs: () => number;
	stop: () => void;
}

// now reads the same clock as the rest of the turn, so a test can fix it. The
// time counts only while the run plays: a pause adds the time since the last
// resume to the time spent, and a resume sets a timer for the time left.
export function startTurnClock(limitMs: number, now: () => Date, pause: Pick<RunPause, "paused" | "onChange">): TurnClock {
	const controller = new AbortController();
	let spentMs = 0;
	// When the run last started playing, or the turn started.
	let since = now().getTime();
	let timer: NodeJS.Timeout | undefined;

	const play = (): void => {
		since = now().getTime();
		timer = setTimeout(() => controller.abort(TIME_LIMIT), limitMs - spentMs);
	};

	const hold = (): void => {
		spentMs += now().getTime() - since;
		clearTimeout(timer);
	};

	if (!pause.paused()) {
		play();
	}

	const stopListening = pause.onChange((paused) => (paused ? hold() : play()));

	return {
		signal: controller.signal,
		remainingMs: () => limitMs - spentMs - (pause.paused() ? 0 : now().getTime() - since),
		stop: () => {
			stopListening();
			clearTimeout(timer);
		},
	};
}
