// Changes: docs/design/core/mod/actions/changes.md

import { z } from "zod";
import { parseLine, stripState } from "../events.js";
import type { GameClient } from "../game/client.js";
import type { Logger } from "../log.js";
import { BLOCKERS } from "../schemas.js";
import { CITY } from "../state/cities.js";
import { UNIT } from "../state/units.js";
import type { Watch } from "./actions.js";

// An ok result means the game took the request, not that it is done.
export const TOOK_REQUEST = "The game took the request.";

// It covers a held end turn too, so it names both turns.
export const HOLDS_REQUEST = "The request is allowed, and it is held. It goes out once you and every person playing have ended your turns, so nothing has changed yet. Don't send it again. If the game no longer allows it by then, your next turn's events say why.";

export const CHANGED = z.object({
	units: z.array(z.union([z.object({ id: z.number(), gone: z.literal(true) }), UNIT])),
	cities: z.array(CITY),
	blockers: BLOCKERS,
	shown: z.boolean().describe("False when the time ran out before the game showed the effect, so the records may be the old ones."),
});

// Timing: docs/findings/actions/action-timing.md
const WAITS = { eventMs: 3000, fixedMs: 300 };

export interface DoneListener {
	wait: (token: number, ms: number) => Promise<boolean>;
	stop: () => void;
}

// Start before sending, since the line can come before the result.
export function listenForDone(client: GameClient): DoneListener {
	const done = new Set<number>();
	const waiters = new Map<number, () => void>();

	const onOutput = (line: string): void => {
		const parsed = parseLine(stripState(line));

		if (parsed.result === "event" && parsed.event.type === "action_done") {
			done.add(parsed.event.token);
			waiters.get(parsed.event.token)?.();
		}
	};

	client.on("output", onOutput);

	return {
		wait: (token, ms) => done.has(token) ? Promise.resolve(true) : new Promise((resolve) => {
			const timer = setTimeout(() => resolve(false), ms);

			waiters.set(token, () => {
				clearTimeout(timer);
				resolve(true);
			});
		}),
		stop: () => client.off("output", onOutput),
	};
}

export interface WatchedAction {
	tool: string;
	player: number;
	watch: Watch;
}

// A failed read falls back to the took-the-request text.
export async function describeChanges(
	client: GameClient,
	logger: Logger,
	{ tool, player, watch }: WatchedAction,
	listener: DoneListener,
	waits = WAITS,
): Promise<string> {
	if (watch.event === undefined) {
		await new Promise((resolve) => setTimeout(resolve, waits.fixedMs));
	} else {
		await listener.wait(watch.token, waits.eventMs);
	}

	const changed = await client.call("SentientSystems_GetChanged", [watch.token], CHANGED, "action changes");

	if (!changed.ok) {
		logger.warn("action_changes_failed", `Can't read what ${tool} changed, so it returns that the game took the request: ${changed.error}`, { tool, player, token: watch.token, reason: changed.error });

		return TOOK_REQUEST;
	}

	const { shown, ...records } = changed.value;

	if (!shown) {
		logger.warn("action_late", `The game didn't show ${tool}'s effect in time, so its records may be the old ones`, { tool, player, token: watch.token });
	}

	return JSON.stringify(shown ? records : { ...records, shown });
}
