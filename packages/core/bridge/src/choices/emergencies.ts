// Schema: docs/findings/choices/emergencies.md

import { z } from "zod";
import { PLAYER_ENTRY } from "../schemas.js";

export const EMERGENCIES_CHOICE = z.array(z.object({
	type: z.string().describe("Such as EMERGENCY_CAPTURE_CITY_STATE."),
	name: z.string().describe("In the game's language, as the popup shows it."),
	description: z.string().optional().describe("In the game's language, as the popup shows it, without its icons and colors. Left out when the game has no text."),
	goal: z.string().optional().describe("In the game's language, as the popup shows it, without its icons and colors. Left out when the game has no text."),
	target: z.number().optional().describe("The target's player ID. Left out for a competition, which has none."),
	targetUnmet: z.literal(true).optional().describe("There in place of target for one that the player hasn't met."),
	targetCity: z.string().optional().describe("The target city's name. Left out with none."),
	hostile: z.boolean(),
	turnsLeft: z.number().describe("Negative for a finished emergency."),
	succeeded: z.boolean().optional().describe("For a finished emergency. Left out for one that is going."),
	options: z.array(z.enum(["join", "reject", "acknowledge"])).describe(
		"join and reject for an emergency that hasn't begun, and acknowledge for any other.",
	),
	members: z.array(PLAYER_ENTRY),
	goals: z.array(z.string()).describe("The goals the popup lists."),
	scoring: z.array(z.string()).optional().describe("How to gain score. Left out for the target."),
	buffs: z.array(z.string()).describe("The temporary buffs."),
	rewards: z.object({ members: z.array(z.string()), target: z.array(z.string()) }).describe(
		"The lines for members and, when hostile, the target.",
	),
})).optional().describe(
	"Left out of the choices with no emergency to look at. The game offers one at a time, so it holds the next one, there only while the emergency blocker is up.",
);
