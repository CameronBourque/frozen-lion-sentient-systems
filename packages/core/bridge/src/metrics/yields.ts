// The yields in each player's metrics, from
// mod/Scripts/Metrics/SentientSystemsCore_MetricsYields.lua.

import { z } from "zod";

const CITY_SUM = z.number().describe(
	"Per turn, the sum of each city's yield rounded down to a tenth, as the city table of the Reports screen shows it.",
);

const PER_TURN = z.number().describe("Per turn, rounded down to a tenth as the top bar shows it.");

export const YIELDS = z.object({
	science: PER_TURN,
	culture: PER_TURN,
	faith: PER_TURN,
	gold: z.object({
		balance: z.number().describe("Rounded down, as the top bar shows it."),
		gross: z.number().describe("The income per turn before upkeep, rounded down to a tenth."),
		net: z.number().describe("The income per turn less upkeep, rounded down to a tenth as the top bar shows it."),
	}),
	production: CITY_SUM,
	food: CITY_SUM,
	favor: z.object({ balance: z.number(), perTurn: PER_TURN }).optional().describe(
		"Diplomatic favor. Left out without Gathering Storm.",
	),
});
