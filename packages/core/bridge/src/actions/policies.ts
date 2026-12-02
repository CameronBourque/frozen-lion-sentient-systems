// The policies action, which runs the call in
// Scripts/Actions/SentientSystemsCore_ActionsPolicies.lua. The core mod reads
// the slots by their numbers from 0, which luaCall can't write.

import { luaString } from "../lua.js";
import type { TunerClient } from "../tuner/client.js";
import { type ActionResult, sendAction } from "./actions.js";

// Sets the policy in every slot of the player's government. slots lists each
// slot by its number in the government choice, from 0, with a policy type such
// as POLICY_DISCIPLINE, or null to leave it empty. An ok result means the game
// took the change.
export function setPolicies(client: TunerClient, playerID: number, slots: (string | null)[]): Promise<ActionResult> {
	const entries = slots.map((policy, slot) => `[${slot}] = ${policy === null ? "false" : luaString(policy)}`);

	return sendAction(client, `SentientSystems_SetPolicies(${playerID}, {${entries.join(", ")}})`);
}
