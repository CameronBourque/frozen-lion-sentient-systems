// Research actions: docs/design/core/mod/actions/research.md

import { z } from "zod";
import { action } from "./actions.js";

interface ResearchKind {
	tool: string;
	kind: string;
	choice: string;
	tree: string;
	example: string;
	lua: string;
}

// Techs and civics work the same way, as the tree screens do.
function researchAction({ tool, kind, choice, tree, example, lua }: ResearchKind) {
	return action({
		tool,
		description: `Research a ${kind} and the prerequisites it needs, as a click on the tree screen does. The type is from get_choices' ${choice} or from ${tree}, such as ${example}, so you can plan several ${kind}s ahead.

Without queue, the path replaces the queue. With queue, it goes to the end, and anything already queued is skipped. A refusal names a ${kind} you have already, one the tree doesn't reveal yet, or one with no path.`,
		input: z.object({
			type: z.string().describe(`The ${kind}'s type, such as ${example}.`),
			queue: z.boolean().optional().describe("Add to the end of the queue instead of replacing it."),
		}),
		lua,
		args: ({ type, queue }) => [type, queue],
	});
}

export const setResearch = researchAction({ tool: "set_research", kind: "tech", choice: "techs", tree: "get_tech_tree", example: "TECH_MINING", lua: "SentientSystems_SetResearch" });

export const setCivic = researchAction({ tool: "set_civic", kind: "civic", choice: "civics", tree: "get_civic_tree", example: "CIVIC_MYSTICISM", lua: "SentientSystems_SetCivic" });
