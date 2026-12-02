// Reads where a city can place a district or wonder, with adjacency bonuses,
// as the placement view shows it, through the stash in stash.ts.

import { z } from "zod";
import { luaCall } from "../lua.js";
import { POSITION, YIELDS } from "../schemas.js";
import { readStash, type StashResult } from "../stash.js";
import type { TunerClient } from "../tuner/client.js";

// A tile where a district or a wonder can go.
const TILE = z.object({
	...POSITION.shape,
	adjacency: YIELDS.optional().describe(
		"A district's adjacency bonus on the tile, by yield, such as science 3, as the placement view shows it. Left out for a wonder, and for a tile with no bonus.",
	),
});

export const PLACEMENT = z.object({
	tiles: z.array(TILE).describe("The tiles the city owns where the district or wonder can go now."),
	purchaseTiles: z.array(TILE).describe(
		"The tiles the city could buy where it could go. It lists every tile to buy, while the panel counts a district's tile to buy only when it has a bonus. Neighborhood housing isn't included.",
	),
});

export type Placement = z.infer<typeof PLACEMENT>;

export function readPlacement(client: TunerClient, playerID: number, cityID: number, typeName: string): Promise<StashResult<Placement>> {
	return readStash(client, luaCall("SentientSystems_GetPlacement", playerID, cityID, typeName), PLACEMENT, "placement");
}
