// The agents' memory, with one owner: docs/design/memory.md#restore

import path from "node:path";
import { explainFailure, type GameClient } from "../game/client.js";
import type { Logger } from "../log.js";
import { chooseSnapshotFolder, copyMemory } from "./snapshots.js";
import { memoryFolder, memoryRoot } from "./store.js";

// The only way for a turn or a tool to reach an agent's files.
export interface MemorySource {
	// action gets the agent's folder. It can't wait, so no copy cuts in.
	use: <T>(playerID: number, action: (folder: string) => T) => Promise<T>;
}

export interface AgentMemory extends MemorySource {
	// given is the core mod's path, beside the saves.
	openSnapshots: (given: string | undefined) => void;
	// Copies before it returns, so no agent writes in between. Never rejects.
	takeSnapshot: (id: string) => Promise<void>;
}

export function createAgentMemory(client: Pick<GameClient, "lines">, logger: Logger, configFile: string): AgentMemory {
	const root = memoryRoot(configFile);
	let snapshots: string | undefined;

	const openSnapshots = (given: string | undefined): void => {
		const { folder, warning } = chooseSnapshotFolder(given, path.join(root, "checkpoints"));

		snapshots = folder;

		if (warning !== undefined) {
			logger.warn("snapshot_folder", warning, { folder });
		}
	};

	const takeSnapshot = async (id: string): Promise<void> => {
		try {
			if (snapshots === undefined) {
				throw new Error("The bridge hasn't read the snapshots' folder from the game yet");
			}

			copyMemory(root, path.join(snapshots, id));
		} catch (error) {
			const reason = (error as Error).message;

			logger.warn("snapshot_failed", `The agents' memory wasn't copied for the save with checkpoint ID ${id}: ${reason}`, { id, reason });

			return;
		}

		logger.debug("snapshot", `Copied the agents' memory for the save with checkpoint ID ${id}`, { id });

		try {
			await client.lines("SentientSystems_KeepSnapshot", [id]);
		} catch (error) {
			logger.warn("snapshot_not_kept", explainFailure(error, "note of the last memory snapshot"), { id });
		}
	};

	return {
		use: (playerID, action) => new Promise((resolve) => {
			resolve(action(memoryFolder(configFile, playerID)));
		}),
		openSnapshots,
		takeSnapshot,
	};
}
