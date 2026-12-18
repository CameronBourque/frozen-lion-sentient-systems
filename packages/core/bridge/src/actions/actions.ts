// Actions: docs/design/core/mod/actions/README.md

import { z } from "zod";
import type { GameClient } from "../game/client.js";
import type { LuaValue } from "../game/lua.js";

export const ACTION_FAILURE = z.object({
	ok: z.literal(false),
	reason: z.string().describe(
		"Why the action failed. It comes from the game's own check where it gives one, and from the core mod's own message otherwise.",
	),
});

// Watch: docs/design/core/mod/actions/changes.md
const WATCH = z.object({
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

// A failure to reach the game comes back as a failed result.
export async function sendAction<Result extends ActionResult = ActionResult>(
	client: GameClient,
	name: string,
	args: LuaValue[],
	schema: z.ZodType<Result> = ACTION_RESULT as unknown as z.ZodType<Result>,
): Promise<Result | ActionFailure> {
	const result = await client.call(name, args, schema, "action result");

	return result.ok ? result.value : { ok: false, reason: result.error };
}
