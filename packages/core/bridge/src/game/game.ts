// Game facts: docs/design/core/mod/game.md

import { z } from "zod";
import type { GameClient, StashResult } from "./client.js";

export const GAME = z.object({
	turn: z.int().min(0),
	player: z.int().min(0).optional().describe("The player that an MCP client acts for now. Left out when no agent has a turn to play."),
	name: z.string().optional().describe("The player's name. Left out with the player."),
	checkpoint: z.string().optional().describe("The checkpoint ID that the game's next save takes. Left out when the core mod couldn't write one."),
});

export type GameFacts = z.infer<typeof GAME>;

// With a player ID, the facts are that player's.
export function readGame(client: GameClient, playerID?: number): Promise<StashResult<GameFacts>> {
	return client.call("SentientSystems_GetGame", playerID === undefined ? [] : [playerID], GAME, "game");
}
