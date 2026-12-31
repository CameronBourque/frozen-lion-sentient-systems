// Checkpoint IDs: docs/design/memory.md#checkpoint-ids

import { randomUUID } from "node:crypto";
import { z } from "zod";
import type { GameClient } from "../game/client.js";
import type { Logger } from "../log.js";
import { logEvent } from "../log-events.js";

export const CHECKPOINT = z.object({
	checkpoint: z.string().describe("The new ID, now in the game."),
	previous: z.string().optional().describe("The ID it replaced. Left out when the game had none."),
});

// Warns and never throws, so the turn still ends.
export async function writeCheckpoint(client: GameClient, logger: Logger, player: number): Promise<void> {
	const id = randomUUID();
	const written = await client.call("SentientSystems_SetCheckpoint", [id], CHECKPOINT, "checkpoint");

	if (!written.ok) {
		logger.warn("checkpoint_failed", `Couldn't write a checkpoint ID for player ${player}, so a save keeps the one before it: ${written.error}`, { player, reason: written.error });

		return;
	}

	const { previous } = written.value;

	logEvent(logger, "checkpoint", `Player ${player} reached checkpoint ${id}`, { player, id, ...(previous === undefined ? {} : { previous }) });
}
