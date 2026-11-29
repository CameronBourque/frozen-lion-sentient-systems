// The era in each player's metrics, from
// mod/Scripts/Metrics/SentientSystemsCore_MetricsEra.lua.

import { z } from "zod";
import { AGE } from "../schemas.js";

export const ERA = z.object({
	type: z.string().describe("The era, such as ERA_RENAISSANCE, which is the same for every player."),
	score: z.number().describe("The player's era score."),
	age: AGE.describe("The age the player is in."),
	thresholds: z.object({
		normal: z.number().optional().describe("Left out in the Dramatic Ages mode."),
		golden: z.number(),
	}).optional().describe("The era score the next normal and golden age need. Left out in the final era."),
}).optional().describe("Left out in a game without the Rise and Fall expansion, which adds ages.");
