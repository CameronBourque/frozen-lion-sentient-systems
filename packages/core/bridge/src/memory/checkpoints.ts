// Checkpoint IDs: docs/design/memory.md#checkpoint-ids

import { z } from "zod";
import type { GameClient } from "../game/client.js";
import type { Logger } from "../log.js";
import { logEvent } from "../log-events.js";
import { chooseSnapshotFolder } from "./snapshots.js";

export const CHECKPOINTS = z.object({
	loaded: z.string().optional().describe("The ID of the save that was loaded. Left out in a new game, and for a save with none."),
	saves: z.array(z.string()).describe("The IDs of the saves since the load, oldest first."),
	next: z.string().optional().describe("The ID that the next save takes. Left out when the core mod couldn't write one."),
	folder: z.string().optional().describe("The full path of the folder for memory snapshots, beside the saves. Left out when the game gives no path."),
});

// A load resets the socket, so each connect may follow one.
export async function readCheckpoints(client: GameClient, logger: Logger, configFile: string): Promise<void> {
	const read = await client.call("SentientSystems_GetCheckpoints", [], CHECKPOINTS, "checkpoints");

	if (!read.ok) {
		logger.warn("checkpoints_unread", `Couldn't read the game's checkpoint IDs: ${read.error}`, { reason: read.error });

		return;
	}

	const { loaded, saves, next, folder } = read.value;
	const snapshots = chooseSnapshotFolder(folder, configFile);

	if (next !== undefined) {
		logEvent(logger, "checkpoint", `The game's next save takes checkpoint ID ${next}`, { id: next, before: loaded === undefined ? saves : [loaded, ...saves] });
	}

	if (snapshots.warning !== undefined) {
		logger.warn("snapshot_folder", snapshots.warning, { folder: snapshots.folder });
	}
}
