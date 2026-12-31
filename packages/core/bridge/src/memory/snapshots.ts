// Memory snapshots: docs/design/memory.md#snapshots

import fs from "node:fs";
import path from "node:path";
import { explainFailure, type GameClient } from "../game/client.js";
import type { Logger } from "../log.js";
import { memoryRoot } from "./store.js";

const PLAYER_FOLDER = /^player-\d+$/;

export interface Snapshots {
	// given is the core mod's path, beside the saves.
	open: (given: string | undefined) => void;
	// Copies before it returns, so no agent writes in between. Never rejects.
	take: (id: string) => Promise<void>;
}

export function createSnapshots(client: Pick<GameClient, "lines">, logger: Logger, configFile: string): Snapshots {
	const memory = memoryRoot(configFile);
	let folder: string | undefined;

	const open = (given: string | undefined): void => {
		const chosen = chooseFolder(given, path.join(memory, "checkpoints"));

		({ folder } = chosen);

		if (chosen.warning !== undefined) {
			logger.warn("snapshot_folder", chosen.warning, { folder });
		}
	};

	const take = async (id: string): Promise<void> => {
		try {
			if (folder === undefined) {
				throw new Error("The bridge hasn't read the snapshots' folder from the game yet");
			}

			copyMemory(memory, path.join(folder, id));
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

	return { open, take };
}

function chooseFolder(given: string | undefined, fallback: string): { folder: string; warning?: string } {
	const useFallback = (reason: string) => ({
		folder: fallback,
		warning: `${reason}, so memory snapshots go to ${fallback}. A copy of your saves won't hold the agents' memory`,
	});

	if (given === undefined) {
		return useFallback("The game gave no path for its saves");
	}

	// The log hides the home folder only in a path with backslashes.
	const folder = path.normalize(given);

	try {
		checkWritable(folder);
	} catch (error) {
		return useFallback(`The bridge can't write to ${folder} (${(error as Error).message})`);
	}

	return { folder };
}

// On Windows, fs.access doesn't check a folder's permissions.
function checkWritable(folder: string): void {
	fs.mkdirSync(folder, { recursive: true });
	fs.rmdirSync(fs.mkdtempSync(path.join(folder, "write-test-")));
}

// With no memory yet, the snapshot is an empty folder, not a missing one.
function copyMemory(memory: string, snapshot: string): void {
	if (fs.existsSync(snapshot)) {
		return;
	}

	const temporary = `${snapshot}.tmp`;
	const players = fs.existsSync(memory) ? fs.readdirSync(memory).filter((name) => PLAYER_FOLDER.test(name)) : [];

	try {
		fs.rmSync(temporary, { recursive: true, force: true });
		fs.mkdirSync(temporary, { recursive: true });
		players.forEach((name) => fs.cpSync(path.join(memory, name), path.join(temporary, name), { recursive: true }));
		fs.renameSync(temporary, snapshot);
	} catch (error) {
		fs.rmSync(temporary, { recursive: true, force: true });
		throw error;
	}
}
