// Game facts: docs/design/core/mod/game.md

import { z } from "zod";
import type { GameClient, StashResult } from "./client.js";

export const GAME = z.object({
	turn: z.int().min(0),
	player: z.int().min(0).optional().describe("The player that an MCP client acts for now. Left out when no agent has a turn to play."),
});

export type GameFacts = z.infer<typeof GAME>;

export function readGame(client: GameClient): Promise<StashResult<GameFacts>> {
	return client.call("SentientSystems_GetGame", [], GAME, "game");
}
