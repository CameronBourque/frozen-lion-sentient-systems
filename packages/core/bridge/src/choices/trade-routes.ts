// The schema for the trade route choice: each idle trader in a city, as the
// route chooser opens for it. All text is in the game's language.

import { z } from "zod";
import { CITY_REF } from "../schemas.js";

export const TRADE_ROUTES_CHOICE = z.array(z.object({
	unit: z.number().describe("The trader's unit ID."),
	name: z.string(),
	city: CITY_REF.describe("The city the route starts from. get_trade_routes for this city lists the destinations."),
})).optional().describe("Left out when no idle trader stands in a city.");
