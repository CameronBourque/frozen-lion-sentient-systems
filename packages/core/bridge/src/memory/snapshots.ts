// Memory snapshots: docs/design/memory.md#snapshots

import fs from "node:fs";
import path from "node:path";

const PLAYER_FOLDER = /^player-\d+$/;

// given is the core mod's path, beside the saves.
export function chooseSnapshotFolder(given: string | undefined, fallback: string): { folder: string; warning?: string } {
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
export function copyMemory(memory: string, snapshot: string): void {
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
