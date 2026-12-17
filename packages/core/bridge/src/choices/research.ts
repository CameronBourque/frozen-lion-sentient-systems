// Schema: docs/findings/choices/research.md

import { z } from "zod";
import { RESEARCH_ITEM } from "../schemas.js";

export const RESEARCH_OPTION = RESEARCH_ITEM.extend({
	current: z.literal(true).optional().describe("True for the one in research. Left out otherwise."),
});
