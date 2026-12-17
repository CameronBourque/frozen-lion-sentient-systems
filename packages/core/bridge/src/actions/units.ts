// Unit orders: docs/design/core/mod/actions/units.md

import { luaCall, type LuaValue } from "../lua.js";
import type { Position } from "../schemas.js";
import type { TunerClient } from "../tuner/client.js";
import { type ActionResult, sendAction } from "./actions.js";

export type UnitOrder =
	| { action: "fortify" | "sleep" | "skip" | "alert" | "heal" | "explore" | "wake" | "delete" | "found_city" | "pillage" | "excavate" | "plunder" | "concert" }
	| { action: "activate" | "harvest_wonder" | "found_religion" | "spread_religion" | "remove_heresy" | "heal_followers" | "evangelize_belief" | "launch_inquisition" | "condemn_heretic" }
	| { action: "remove_feature" | "harvest" | "repair" | "remove_improvement" | "clear_fallout" | "add_production" }
	| { action: "upgrade" | "exit_formation" }
	| { action: "form_corps" | "form_army" | "enter_formation"; with: number }
	| { action: "promote"; promotion: string }
	| { action: "build_road"; route?: string }
	| { action: "improve"; improvement: string }
	| ({ action: "attack" | "priority_target" | "rebase" | "deploy" | "airlift" | "paradrop" } & Position)
	| ({ action: "wmd_strike"; device: string } & Position);

// An order has at most one of these.
const ARGUMENT_FIELDS = ["promotion", "improvement", "route", "with", "device"] as const;

type ArgumentField = (typeof ARGUMENT_FIELDS)[number];

function orderArgument(order: UnitOrder): LuaValue {
	const field = ARGUMENT_FIELDS.find((name) => name in order);

	return field === undefined ? undefined : (order as Partial<Record<ArgumentField, string | number>>)[field];
}

export function unitAction(client: TunerClient, playerID: number, unitID: number, order: UnitOrder): Promise<ActionResult> {
	const tile = "x" in order ? order : undefined;

	return sendAction(client, luaCall("SentientSystems_UnitAction", playerID, unitID, order.action, tile?.x, tile?.y, orderArgument(order)));
}
