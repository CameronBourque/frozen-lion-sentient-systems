// Memory snapshots: docs/design/memory.md#snapshots

import fs from "node:fs";
import path from "node:path";

interface SnapshotFolder {
	folder: string;
	warning?: string;
}

// given is the core mod's path, beside the saves.
export function chooseSnapshotFolder(given: string | undefined, configFile: string): SnapshotFolder {
	const fallback = path.join(path.dirname(configFile), "memory", "checkpoints");
	const useFallback = (reason: string): SnapshotFolder => ({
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
