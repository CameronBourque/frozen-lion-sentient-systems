// Schema: docs/design/evaluation/metrics-line.md

import { z } from "zod";

export const EMPIRE = z.object({
	military: z.number().describe("Military strength, rounded as the leader panel shows it."),
	cities: z.number(),
	population: z.number().describe("Summed over the player's cities."),
	techs: z.number().describe("The number of techs researched."),
	civics: z.number().describe("The number of civics researched."),
});
