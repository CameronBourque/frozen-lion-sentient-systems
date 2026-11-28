// The yields in each player's metrics, from
// mod/Scripts/Metrics/SentientSystemsCore_MetricsYields.lua.

import { z } from "zod";

const PER_TURN = z.number().describe("Per turn, to one decimal.");

export const YIELDS = z.object({
	science: PER_TURN,
	culture: PER_TURN,
	faith: PER_TURN,
	gold: z.object({
		balance: z.number().describe("Rounded down, as the top bar shows it."),
		gross: z.number().describe("The income per turn before upkeep, to one decimal."),
		net: z.number().describe("The income per turn less upkeep, as the top bar shows it, to one decimal."),
	}),
	production: z.number().describe("Per turn, summed over the player's cities, to one decimal."),
	food: z.number().describe("Per turn, summed over the player's cities, to one decimal."),
	favor: z.object({ balance: z.number(), perTurn: PER_TURN }).optional().describe(
		"Diplomatic favor. Left out without Gathering Storm.",
	),
});
