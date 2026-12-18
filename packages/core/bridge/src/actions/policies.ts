// Policies: docs/design/core/mod/actions/government.md

import type { GameClient } from "../game/client.js";
import { type ActionResult, sendAction } from "./actions.js";

// Slots count from 0, and false empties a slot, since nil would skip it.
export function setPolicies(client: GameClient, playerID: number, slots: (string | null)[]): Promise<ActionResult> {
	const policies = Object.fromEntries(slots.map((policy, slot) => [slot, policy ?? false]));

	return sendAction(client, "SentientSystems_SetPolicies", [playerID, policies]);
}
