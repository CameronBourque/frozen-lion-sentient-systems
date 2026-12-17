// Policies: docs/design/core/mod/actions/government.md

import { luaString } from "../lua.js";
import type { TunerClient } from "../tuner/client.js";
import { type ActionResult, sendAction } from "./actions.js";

// Slots count from 0, which luaCall can't write as a table.
export function setPolicies(client: TunerClient, playerID: number, slots: (string | null)[]): Promise<ActionResult> {
	const entries = slots.map((policy, slot) => `[${slot}] = ${policy === null ? "false" : luaString(policy)}`);

	return sendAction(client, `SentientSystems_SetPolicies(${playerID}, {${entries.join(", ")}})`);
}
