// Schema: docs/design/core/mod/state.md

import { z } from "zod";

export const RELIGION = z.object({
	pantheon: z.string().optional().describe(
		"The player's pantheon belief, such as BELIEF_GOD_OF_THE_SEA. Left out before they have one.",
	),
	pantheonFaith: z.number().optional().describe(
		"The faith the next pantheon needs. There only before the player has a pantheon.",
	),
	prophet: z.boolean().optional().describe(
		"Whether the player has a Great Prophet. There only between their pantheon and their first belief.",
	),
	founded: z.object({
		type: z.string().describe("Such as RELIGION_CATHOLICISM."),
		name: z.string(),
		beliefs: z.array(z.string()).describe("By type."),
		holyCity: z.number().optional().describe("A city ID. Left out once no city holds it."),
		majority: z.number().describe("The count of cities where it is the majority religion."),
		cities: z.array(z.object({
			owner: z.number().optional(),
			city: z.number().optional(),
			unmet: z.literal(true).optional().describe("There in place of owner and city for a city of a player they haven't met."),
			followers: z.number(),
		})).describe(
			"Each city of any player with followers of it.",
		),
	}).optional().describe("The religion the player founded. Left out before they found one."),
});
