// Era actions: docs/design/core/mod/actions/dedications.md

import { z } from "zod";
import { action } from "./actions.js";

const CHOOSE_DEDICATIONS = `Make the dedications of the era that began, as the dedication popup's confirm does. Each is the type of one of get_choices' dedications.options, such as COMMEMORATION_SCIENTIFIC.

Give as many as dedications.picks: 1, or 3 in a heroic age. A refusal names the dedications offered.`;

export const chooseDedications = action({
	tool: "choose_dedications",
	description: CHOOSE_DEDICATIONS,
	input: z.object({
		dedications: z.array(z.string()).describe("The dedications' types, as many as the picks."),
	}),
	lua: "SentientSystems_ChooseDedications",
	args: ({ dedications }) => [dedications],
});
