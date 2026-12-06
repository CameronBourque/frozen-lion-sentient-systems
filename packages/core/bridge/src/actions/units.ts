// The unit order action, which runs the call in
// Scripts/Actions/SentientSystemsCore_ActionsUnits.lua.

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

// The fields of an order that the core mod reads as its type argument. An order
// has at most one of them.
const ARGUMENT_FIELDS = ["promotion", "improvement", "route", "with", "device"] as const;

type ArgumentField = (typeof ARGUMENT_FIELDS)[number];

// Returns the order's type argument: its argument field, or undefined for nil.
function orderArgument(order: UnitOrder): LuaValue {
	const field = ARGUMENT_FIELDS.find((name) => name in order);

	return field === undefined ? undefined : (order as Partial<Record<ArgumentField, string | number>>)[field];
}

// Gives a unit an order, such as a stance, an upgrade, a job on its tile, a
// plunder of the trade route through it, a religious order, an attack or
// priority target, an air move to a tile, or a WMD strike. A promotion, an
// improvement, a route, the unit to join a formation with, or the device, such
// as WMD_NUCLEAR_DEVICE, goes in its own field.
export function unitAction(client: TunerClient, playerID: number, unitID: number, order: UnitOrder): Promise<ActionResult> {
	const tile = "x" in order ? order : undefined;

	return sendAction(client, luaCall("SentientSystems_UnitAction", playerID, unitID, order.action, tile?.x, tile?.y, orderArgument(order)));
}
