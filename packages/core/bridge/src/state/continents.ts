// Schema: docs/findings/state/continents.md

import { z } from "zod";

export const CONTINENT = z.object({
	index: z.number().describe("The index that a tile's continent holds."),
	type: z.string().describe("Such as CONTINENT_PANGAEA."),
	name: z.string().describe("In the game's language."),
});
