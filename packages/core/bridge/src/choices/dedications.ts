// Schema: docs/findings/choices/dedications.md

import { z } from "zod";

export const DEDICATIONS_CHOICE = z.object({
	era: z.string().describe("The name of the era that began."),
	age: z.enum(["heroic", "golden", "dark", "normal"]).describe("The player's age for the era that ended."),
	picks: z.number().describe("How many dedications the player must make, which is several in a heroic age."),
	options: z.array(z.object({
		type: z.string().describe("The dedication the choice sends, such as COMMEMORATION_SCIENTIFIC."),
		name: z.string().describe("The popup's category text."),
		description: z.string().describe("Its bonus for the age, in the game's language, without its icons and colors."),
	})),
}).optional().describe(
	"Left out of the choices with no dedication to make: there only while the dedication blocker is up.",
);
