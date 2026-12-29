// Unit actions: docs/design/core/mod/actions/units.md

import { z } from "zod";
import { type OrderRow, action, orders, refuseHalfTile } from "./actions.js";

const MOVE_UNIT = `Move one of your units to a tile at x and y, by the game's own path, over as many turns as it takes. It never attacks and never declares war, so attack with unit_action.

The result holds the unit's record after the move, as get_state's units show it. It shows the tile where the unit stopped this turn, with its destination when the move goes on. shown is false when the game hadn't finished the move in time, so the record may be the old one.

A path through unrevealed tiles assumes they can be crossed. If a revealed tile blocks the way, the move is cancelled, the events say so, and the unit needs new orders.`;

const START_TRADE_ROUTE = `Start a trade route from the city a trader stands in, to a destination from get_trade_routes for that city. A destination is named by its owner and id. The trader then travels the route.

get_choices' tradeRoutes lists each idle trader with its city. A refusal names why, such as a trader that already has a route or no free route slot.`;

const UNIT_ID = z.int().describe("The unit's id, from get_state.");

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

const UNIT_ACTION = `Give one of your units an order. A failed order returns the game's reason, or the core mod's when the game gives none, such as which units can join a formation.

The result holds the unit's record after the order, or gone: true when the order removed it. found_city also holds the new city's record, as get_state's cities show it.`;

const COORDINATE = z.int().optional();

const UNIT_FIELDS = z.object({
	unitID: UNIT_ID,
	x: COORDINATE.describe("The target tile, for the orders that take one."),
	y: COORDINATE,
	with: z.int().optional().describe("The other unit's id, for form_corps, form_army, and enter_formation."),
	promotion: z.string().optional().describe("For promote."),
	improvement: z.string().optional().describe("For improve."),
	route: z.string().optional().describe("For build_road, such as ROUTE_MODERN_ROAD."),
	device: z.string().optional().describe("For wmd_strike, such as WMD_NUCLEAR_DEVICE."),
});

type UnitArgument = "with" | "promotion" | "improvement" | "route" | "device";

// The core mod checks the order's fields and names the missing ones.
function unitOrder(description: string, argument?: UnitArgument): OrderRow<typeof UNIT_FIELDS> {
	return {
		description,
		lua: "SentientSystems_UnitAction",
		args: (input, name) => [input.unitID, name, input.x, input.y, argument === undefined ? undefined : input[argument]],
	};
}

export const unitAction = orders({
	tool: "unit_action",
	intro: UNIT_ACTION,
	key: "action",
	fields: UNIT_FIELDS,
	refuse: refuseHalfTile,
	rows: {
		fortify: unitOrder("Fortify until woken."),
		sleep: unitOrder("Sleep until woken."),
		skip: unitOrder("Skip this turn."),
		alert: unitOrder("Sleep until an enemy comes into view."),
		heal: unitOrder("Fortify until healed."),
		explore: unitOrder("Explore on its own each turn, as the game's auto-explore does, until you wake it. It moves at once, and leaves the units that need orders."),
		wake: unitOrder("Wake a sleeping or fortified unit, or stop its auto-explore or queued move."),
		delete: unitOrder("Disband the unit."),
		found_city: unitOrder("Found a city on the unit's tile."),
		pillage: unitOrder("Pillage the improvement or district on the unit's tile, then the road on a second order."),
		excavate: unitOrder("Dig up the antiquity site or shipwreck on an archaeologist's tile, at once. Then choose whose artifact it is with choose_artifact."),
		plunder: unitOrder("Plunder the enemy trade route on the unit's tile."),
		concert: unitOrder("Start a rock band's concert on its tile. When the result says it is held, leave the band where it is."),
		activate: unitOrder("Use a great person's ability on its tile, such as a great engineer's production for a wonder."),
		harvest_wonder: unitOrder("The game's harvest wonder command for a great person."),
		found_religion: unitOrder("Found a religion with a prophet on its Holy Site. Then choose its name and beliefs."),
		spread_religion: unitOrder("Spread the unit's religion from the city it is in. It needs a charge left."),
		remove_heresy: unitOrder("Remove other religions from the city with an inquisitor."),
		heal_followers: unitOrder("Heal the wounded religious units on the unit's tile or next to it."),
		evangelize_belief: unitOrder("Earn one more belief with an apostle. Then choose the belief."),
		launch_inquisition: unitOrder("Launch an inquisition with an apostle."),
		condemn_heretic: unitOrder("The game's condemn heretic command, with which a military unit kills an enemy religious unit."),
		remove_feature: unitOrder("Remove the feature on the unit's tile with a builder."),
		harvest: unitOrder("Harvest the resource on the unit's tile with a builder."),
		repair: unitOrder("Repair the pillaged improvement, or the road, on the unit's tile."),
		remove_improvement: unitOrder("Remove the improvement on the unit's tile."),
		clear_fallout: unitOrder("Clear the nuclear fallout on the unit's tile for a build charge."),
		add_production: unitOrder("Add a builder's or engineer's production to what the city builds, from the city or the district's tile."),
		upgrade: unitOrder("Upgrade the unit, for gold and any resources."),
		exit_formation: unitOrder("Split a corps or an army."),
		form_corps: unitOrder("Join the unit in with to form a corps. Without with, the reason lists the units that can join.", "with"),
		form_army: unitOrder("Join the unit in with to form an army. Without with, the reason lists the units that can join.", "with"),
		enter_formation: unitOrder("Join the formation of the unit in with.", "with"),
		promote: unitOrder("Take the promotion in promotion, such as PROMOTION_BATTLECRY.", "promotion"),
		build_road: unitOrder("Build a road with a military engineer. route is optional, and the game builds the best route you have.", "route"),
		improve: unitOrder("Build the improvement in improvement, such as IMPROVEMENT_FARM, on the unit's tile with a builder.", "improvement"),
		attack: unitOrder("Attack the tile at x and y, as melee, ranged, air, or a ship's coastal raid. It never declares war. A refusal lists the targets."),
		priority_target: unitOrder("Hit the support or civilian unit escorted on the tile at x and y."),
		rebase: unitOrder("Move an air unit to another base at x and y. A refusal names the nearest tiles that work."),
		deploy: unitOrder("The game's deploy command for an air unit, to the tile at x and y."),
		airlift: unitOrder("Airlift a land unit to the tile at x and y."),
		paradrop: unitOrder("Drop a land unit on the tile at x and y."),
		wmd_strike: unitOrder("Launch the device in device, such as WMD_NUCLEAR_DEVICE, at the tile at x and y.", "device"),
	},
});
