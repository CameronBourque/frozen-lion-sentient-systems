// End turn: docs/design/core/mod/actions/turn.md

import { z } from "zod";
import { luaCall } from "../lua.js";
import { BLOCKERS } from "../schemas.js";
import type { TunerClient } from "../tuner/client.js";
import { ACTION_FAILURE, sendAction } from "./actions.js";

export const END_TURN_RESULT = z.discriminatedUnion("ok", [
	z.object({
		ok: z.literal(true),
		skipped: BLOCKERS.optional().describe(
			"With force, the blockers the game skipped, and the units that needed orders. The list leaves out the unit blockers, because the units stand in for them. Left out without force.",
		),
	}),
	ACTION_FAILURE,
]);

export type EndTurnResult = z.infer<typeof END_TURN_RESULT>;

export function endTurn(client: TunerClient, playerID: number, force = false): Promise<EndTurnResult> {
	return sendAction(client, luaCall("SentientSystems_EndTurn", playerID, force), END_TURN_RESULT);
}
