// No answer: docs/design/agents/turn-loop/answer-turns.md#with-no-answer

import { z } from "zod";
import { ACTION_FAILURE, type ActionFailure, sendAction } from "../actions/actions.js";
import { playersName } from "../events.js";
import type { GameClient } from "../game/client.js";
import type { Logger } from "../log.js";

export const CLOSED_SESSIONS = z.discriminatedUnion("ok", [
	z.object({
		ok: z.literal(true),
		closed: z.array(z.number()).describe("The players whose sessions closed. Empty when none was open, or when the agent still has a turn to answer in."),
	}),
	ACTION_FAILURE,
]);

type ClosedSessions = z.infer<typeof CLOSED_SESSIONS>;

// Sends no answer, since a refusal is one.
export async function closeSessions(client: GameClient, logger: Logger, player: number, reason: string): Promise<ClosedSessions | ActionFailure> {
	const result = await sendAction(client, "SentientSystems_CloseSessions", [player], CLOSED_SESSIONS);

	if (!result.ok) {
		logger.warn("sessions_not_closed", `Player ${player}'s leader screens couldn't be closed: ${result.reason}`, { player, reason: result.reason });
	} else if (result.closed.length > 0) {
		logger.warn("sessions_closed", `Player ${player} left the leader screens of ${playersName(result.closed)} with no answer: ${reason}`, { player, from: result.closed, reason });
	}

	return result;
}
