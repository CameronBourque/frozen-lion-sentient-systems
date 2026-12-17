// Research trees: docs/design/core/mod/trees.md

import { z } from "zod";
import { RESEARCH_ITEM } from "../schemas.js";
import { readStash, type StashResult } from "../stash.js";
import type { TunerClient } from "../tuner/client.js";

// The tree's status takes the place of the choice's current.
const NODE = RESEARCH_ITEM.extend({
	type: RESEARCH_ITEM.shape.type.describe(
		"Such as TECH_SAILING. An unrevealed node has a question mark and a number instead, in the tree's order. The numbers link the hidden nodes within one read.",
	),
	era: z.string(),
	status: z.enum(["researched", "current", "ready", "blocked"]),
	cost: RESEARCH_ITEM.shape.cost.optional().describe("Left out for an unrevealed node."),
	turns: RESEARCH_ITEM.shape.turns.optional().describe(
		"There while it is above 0 and the node isn't researched. For the node in research, it is the turns left.",
	),
	prerequisites: z.array(z.string()).describe(
		"By type, or by number such as ?1 for an unrevealed node, as the screen's lines link it.",
	),
}).describe(
	"An unrevealed node keeps only type, era, status, turns, progress, and prerequisites. A researched node has no boost, progress, recommended, or queue.",
);

const PLAYER = z.object({
	player: z.number(),
	researched: z.number().describe("The number of nodes they have researched."),
	era: z.string().optional().describe(
		"The latest era they have researched in. Left out when they have researched nothing.",
	),
});

// Not strict, so a field from a newer core mod is dropped, not a failure.
export const TREE = z.object({
	nodes: z.array(NODE).describe("Every node of the tree, in the tree's order."),
	players: z.array(PLAYER),
});

export type Tree = z.infer<typeof TREE>;

export function readTechTree(client: TunerClient, playerID: number): Promise<StashResult<Tree>> {
	return readStash(client, `SentientSystems_GetTechTree(${playerID})`, TREE, "tech tree");
}

export function readCivicTree(client: TunerClient, playerID: number): Promise<StashResult<Tree>> {
	return readStash(client, `SentientSystems_GetCivicTree(${playerID})`, TREE, "civic tree");
}
