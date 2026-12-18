// Unit orders: docs/design/core/mod/actions/units.md

import { z } from "zod";
import type { GameClient } from "../game/client.js";
import type { LuaValue } from "../game/lua.js";
import type { Position } from "../schemas.js";
import { type ActionResult, action, sendAction } from "./actions.js";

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

export function unitAction(client: GameClient, playerID: number, unitID: number, order: UnitOrder): Promise<ActionResult> {
	const tile = "x" in order ? order : undefined;

	return sendAction(client, "SentientSystems_UnitAction", [playerID, unitID, order.action, tile?.x, tile?.y, orderArgument(order)]);
}

const MOVE_UNIT = `Move one of your units to a tile at x and y, by the game's own path, over as many turns as it takes. It never attacks and never declares war, so attack with unit_action.

The result holds the unit's record after the move, as get_state's units show it. It shows the tile where the unit stopped this turn, with its destination when the move goes on. shown is false when the game hadn't finished the move in time, so the record may be the old one.

A path through unrevealed tiles assumes they can be crossed. If a revealed tile blocks the way, the move is cancelled, the events say so, and the unit needs new orders.`;

const START_TRADE_ROUTE = `Start a trade route from the city a trader stands in, to a destination from get_trade_routes for that city. A destination is named by its owner and id. The trader then travels the route.

get_choices' tradeRoutes lists each idle trader with its city. A refusal names why, such as a trader that already has a route or no free route slot.`;

export const UNIT_ID = z.int().describe("The unit's id, from get_state.");

export const moveUnit = action({
	tool: "move_unit",
	description: MOVE_UNIT,
	input: z.object({
		unitID: UNIT_ID,
		x: z.int(),
		y: z.int(),
	}),
	lua: "SentientSystems_MoveUnit",
	args: ({ unitID, x, y }) => [unitID, x, y],
});

export const startTradeRoute = action({
	tool: "start_trade_route",
	description: START_TRADE_ROUTE,
	input: z.object({
		unitID: UNIT_ID.describe("The trader's id, from tradeRoutes."),
		owner: z.int().describe("The destination city's owner."),
		cityID: z.int().describe("The destination city's id."),
	}),
	lua: "SentientSystems_TradeRoute",
	args: ({ unitID, owner, cityID }) => [unitID, owner, cityID],
});
