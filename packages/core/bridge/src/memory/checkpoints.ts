// Checkpoint IDs: docs/design/memory.md#checkpoint-ids

import { z } from "zod";
import type { GameClient } from "../game/client.js";
import type { Logger } from "../log.js";
import { logEvent } from "../log-events.js";

export const CHECKPOINT_ID = /^[\da-f]{8}(-[\da-f]{4}){3}-[\da-f]{12}$/;

export const CHECKPOINTS = z.object({
	loaded: z.string().optional().describe("The ID of the save that was loaded. Left out in a new game, and for a save with none."),
	saves: z.array(z.string()).describe("The IDs of the saves and the wins since the load, oldest first."),
	next: z.string().optional().describe("The ID that the next save takes. Left out when the core mod couldn't write one."),
	snapshot: z.string().optional().describe("The ID of the last save or win with a memory snapshot. Left out when none has one."),
	folder: z.string().optional().describe("The full path of the folder for memory snapshots, beside the saves. Left out when the game gives no path."),
});

export type Checkpoints = z.infer<typeof CHECKPOINTS>;

// Gives none when the read fails.
export async function readCheckpoints(client: GameClient, logger: Logger): Promise<Checkpoints | undefined> {
	const read = await client.call("SentientSystems_GetCheckpoints", [], CHECKPOINTS, "checkpoints");

	if (!read.ok) {
		// A load resets the socket, and the next connect reads them.
		if (client.isConnected) {
			logger.warn("checkpoints_unread", `Couldn't read the game's checkpoint IDs, so the agents keep the memory they have, which may be another game's: ${read.error}`, { reason: read.error });
		}

		return undefined;
	}

	const { loaded, saves, next } = read.value;

	if (next !== undefined) {
		logEvent(logger, "checkpoint", `The game's next save takes checkpoint ID ${next}`, { id: next, before: loaded === undefined ? saves : [loaded, ...saves] });
	}

	return read.value;
}
