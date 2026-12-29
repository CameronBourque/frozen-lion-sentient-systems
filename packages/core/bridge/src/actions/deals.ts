// Peace: docs/design/core/mod/actions/deals.md

import { setTimeout as sleep } from "node:timers/promises";
import type { GameClient } from "../game/client.js";
import { type ActionResult, sendAction } from "./actions.js";

// An AI answered within a second in a single-player game.
const PEACE_WAIT = { timeoutMs: 5000, intervalMs: 250 };

// A war that goes on after the wait is how an AI's refusal shows.
export async function waitForPeace(client: GameClient, playerID: number, otherPlayerID: number, wait = PEACE_WAIT): Promise<ActionResult> {
	const sent = await sendAction(client, "SentientSystems_ProposePeace", [playerID, otherPlayerID]);

	// No answer can come before the switch that sends a held proposal.
	if (!sent.ok || sent.held) {
		return sent;
	}

	const deadline = Date.now() + wait.timeoutMs;
	let result = await sendAction(client, "SentientSystems_GetPeaceResult", [playerID, otherPlayerID]);

	while (!result.ok && Date.now() < deadline) {
		await sleep(wait.intervalMs);
		result = await sendAction(client, "SentientSystems_GetPeaceResult", [playerID, otherPlayerID]);
	}

	return result;
}
