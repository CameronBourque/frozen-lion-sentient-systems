// End turn: docs/design/core/mod/actions/turn.md

import { z } from "zod";
import { BLOCKERS } from "../schemas.js";
import { ACTION_FAILURE, HELD, action } from "./actions.js";

const END_TURN_RESULT = z.discriminatedUnion("ok", [
	z.object({
		ok: z.literal(true),
		held: HELD,
		skipped: BLOCKERS.optional().describe(
			"With force, the blockers the game skipped, and the units that needed orders. The list leaves out the unit blockers, because the units stand in for them. Left out without force.",
		),
	}),
	ACTION_FAILURE,
]);

const END_TURN = `End your turn, as the Next Turn button does. Call it when get_state's blockers.list and blockers.units are empty.

Without force, it fails while a blocker is left or a unit needs orders, and names each blocker with the choice that resolves it and the ids of those units. It fails while a diplomacy session is open, even with force, and for a second call in one turn.`;

export const endTurn = action({
	tool: "end_turn",
	description: END_TURN,
	input: z.object({
		force: z.boolean().optional().describe("End the turn anyway, skipping the blockers and the units that need orders. Use it only when a blocker has no tool."),
	}),
	endsTurn: true,
	lua: "SentientSystems_EndTurn",
	args: ({ force }) => [force ?? false],
	result: END_TURN_RESULT,
});
