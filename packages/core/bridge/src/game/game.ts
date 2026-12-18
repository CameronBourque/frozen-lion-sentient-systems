// Game facts: docs/design/core/mod/game.md

import { z } from "zod";
import type { GameClient, StashResult } from "./client.js";

export const GAME = z.object({
	turn: z.int().min(0),
	localPlayer: z.int().describe("The player ID of the human at the screen."),
});

export type GameFacts = z.infer<typeof GAME>;

export function readGame(client: GameClient): Promise<StashResult<GameFacts>> {
	return client.call("SentientSystems_GetGame", [], GAME, "game");
}
