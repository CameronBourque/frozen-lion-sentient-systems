// Turn clock: docs/design/agents/turn-loop/stopping.md

import type { Limits } from "../config.js";
import type { RunPause } from "./pause.js";

// Any other abort reason cancels the turn.
export const TIME_LIMIT = "turnMinutes" satisfies keyof Limits;

export interface TurnClock {
	signal: AbortSignal;
	remainingMs: () => number;
	stop: () => void;
}

// Counts only while the run plays, and now lets a test fix the clock.
export function startTurnClock(limitMs: number, now: () => Date, pause: Pick<RunPause, "paused" | "onChange">): TurnClock {
	const controller = new AbortController();
	let spentMs = 0;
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
