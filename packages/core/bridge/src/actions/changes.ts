// Waits for the game to show an action's effect, then reads the records the
// action changed. docs/design/core/mod/actions/changes.md has the design.

import { z } from "zod";
import { parseLine, stripState } from "../events.js";
import type { Logger } from "../log.js";
import { BLOCKERS } from "../schemas.js";
import { CITY } from "../state/cities.js";
import { UNIT } from "../state/units.js";
import { readStash } from "../stash.js";
import type { TunerClient } from "../tuner/client.js";
import type { Watch } from "./actions.js";

// What an action with no records to report returns. An ok result means the
// game took the request, not that it is done.
export const TOOK_REQUEST = "The game took the request.";

export const CHANGED = z.object({
	units: z.array(z.union([z.object({ id: z.number(), gone: z.literal(true) }), UNIT])),
	cities: z.array(CITY),
	blockers: BLOCKERS,
	shown: z.boolean().describe("False when the time ran out before the game showed the effect, so the records may be the old ones."),
});

// The slowest effect in docs/findings/actions/action-timing.md showed after
// 1.9 s, and every other one within 266 ms.
const WAITS = { eventMs: 3000, fixedMs: 300 };

export interface DoneListener {
	// True when the token's line came, and false when the time ran out.
	wait: (token: number, ms: number) => Promise<boolean>;
	stop: () => void;
}

// Starts collecting the core mod's ACTION_DONE lines. Start it before the
// action is sent, because the line can come before its result is read.
export function listenForDone(client: TunerClient): DoneListener {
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

// Returns the tool's text for an action that worked: the changed records as
// compact JSON, with shown only when it is false. A late effect or a failed
// read logs a warning. A failed read falls back to the took-the-request text.
export async function describeChanges(
	client: TunerClient,
	logger: Logger,
	tool: string,
	watch: Watch,
	listener: DoneListener,
	waits = WAITS,
): Promise<string> {
	if (watch.event === undefined) {
		await new Promise((resolve) => setTimeout(resolve, waits.fixedMs));
	} else {
		await listener.wait(watch.token, waits.eventMs);
	}

	const changed = await readStash(client, `SentientSystems_GetChanged(${watch.token})`, CHANGED, "action changes");

	if (!changed.ok) {
		logger.warn("action_changes_failed", `Can't read what ${tool} changed, so it returns that the game took the request: ${changed.error}`, { tool, token: watch.token, reason: changed.error });

		return TOOK_REQUEST;
	}

	const { shown, ...records } = changed.value;

	if (!shown) {
		logger.warn("action_late", `The game didn't show ${tool}'s effect in time, so its records may be the old ones`, { tool, token: watch.token });
	}

	return JSON.stringify(shown ? records : { ...records, shown });
}
