// Reads the trade routes one of the player's cities could start, as the Trade
// Overview's Available Routes tab lists them, through the stash. The core mod
// builds it in SentientSystemsCore_ChoicesTradeRoutes.lua.

import { z } from "zod";
import { CITY_REF, ROUTE_END } from "../schemas.js";
import { readStash, type StashResult } from "../stash.js";
import type { TunerClient } from "../tuner/client.js";

// A city a route could go to.
const DESTINATION = z.object({
	owner: z.number(),
	id: z.number(),
	name: z.string(),
	distance: z.number().describe("Plots from the origin city, ignoring the path."),
	tradingPost: z.boolean().describe("Whether the origin's owner has a trading post in the city."),
	pathBonus: z.boolean().describe("Whether the trading posts on the path add yields to the origin."),
	quest: z.string().optional().describe("The city-state quest a route to the city completes."),
	origin: ROUTE_END.describe("What the origin city receives."),
	destination: ROUTE_END.describe("What the destination city receives."),
});

// Not strict, so a field from a newer core mod is dropped.
export const CITY_ROUTES = z.object({
	city: CITY_REF.describe("The city the routes start from."),
	destinations: z.array(DESTINATION).describe(
		"The cities the game lets a route from the city go to, the player's own first. It needs no trader.",
	),
});

export type CityRoutes = z.infer<typeof CITY_ROUTES>;

export function readCityRoutes(client: TunerClient, playerID: number, cityID: number): Promise<StashResult<CityRoutes>> {
	return readStash(client, `SentientSystems_GetCityRoutes(${playerID}, ${cityID})`, CITY_ROUTES, "city routes");
}
