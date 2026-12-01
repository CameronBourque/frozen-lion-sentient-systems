// Runs an action in the core mod and reads its result. The core mod builds the
// result in Scripts/Actions/SentientSystemsCore_Actions.lua.

import { z } from "zod";
import { readStash } from "../stash.js";
import type { TunerClient } from "../tuner/client.js";

export const ACTION_FAILURE = z.object({
	ok: z.literal(false),
	reason: z.string().describe(
		"Why the action failed. It comes from the game's own check where it gives one, and from the core mod's own message otherwise.",
	),
});

// The watch on an action's effect. docs/design/core/mod/actions/changes.md
// has the design.
export const WATCH = z.object({
	token: z.number(),
	event: z.string().optional().describe("The game event that ends the wait. Left out when the bridge waits a fixed time."),
});

export type Watch = z.infer<typeof WATCH>;

export const ACTION_RESULT = z.discriminatedUnion("ok", [
	z.object({ ok: z.literal(true), watch: WATCH.optional().describe("The watch that waits for the game to show the effect. Left out by an action with no records to report.") }),
	ACTION_FAILURE,
]);

export type ActionFailure = z.infer<typeof ACTION_FAILURE>;

export type ActionResult = z.infer<typeof ACTION_RESULT>;

// Sends the Lua call for an action to the core mod's state and returns its
// result, read with the schema for an action that returns more than ok. A
// failure to reach the game, or a reply that isn't a result, comes back as a
// failed result with that error as the reason.
export async function sendAction<Result extends ActionResult = ActionResult>(
	client: TunerClient,
	call: string,
	schema: z.ZodType<Result> = ACTION_RESULT as unknown as z.ZodType<Result>,
): Promise<Result | ActionFailure> {
	const result = await readStash(client, call, schema, "action result");

	return result.ok ? result.value : { ok: false, reason: result.error };
}
