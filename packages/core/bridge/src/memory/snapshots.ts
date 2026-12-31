// Memory snapshots: docs/design/memory.md#snapshots

import fs from "node:fs";
import path from "node:path";
import { CHECKPOINT_ID } from "./checkpoints.js";

const PLAYER_FOLDER = /^player-\d+$/;
// Windows holds a file for a moment after another program reads it.
const RETRIES = { maxRetries: 3, retryDelay: 50 };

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

// A save's ID names a folder, so one from another player must be a UUID.
export function findSnapshot(folders: string[], id: string): string | undefined {
	return CHECKPOINT_ID.test(id) ? folders.map((folder) => path.join(folder, id)).find((snapshot) => fs.existsSync(snapshot)) : undefined;
}

export function hasMemory(root: string): boolean {
	return playerFolders(root).some((name) => fs.readdirSync(path.join(root, name)).length > 0);
}

// With no memory yet, the snapshot is an empty folder, not a missing one.
export function copyMemory(root: string, folder: string, id: string): void {
	if (!CHECKPOINT_ID.test(id)) {
		throw new Error("The ID isn't a UUID");
	}

	const snapshot = path.join(folder, id);

	if (!fs.existsSync(snapshot)) {
		copyPlayers(root, `${snapshot}.tmp`, (temporary) => fs.renameSync(temporary, snapshot));
	}
}

// Copies first and undoes its renames, so a failure changes nothing.
export function replaceMemory(root: string, snapshot: string | undefined, aside: string | undefined): void {
	copyPlayers(snapshot, path.join(root, "restore.tmp"), (temporary) => {
		const replaced = path.join(temporary, "replaced");

		fs.mkdirSync(replaced);
		renameAll([
			...playerFolders(root).map((name) => ({ from: path.join(root, name), to: aside === undefined ? path.join(replaced, name) : path.join(root, `${name}${aside}`) })),
			...playerFolders(temporary).map((name) => ({ from: path.join(temporary, name), to: path.join(root, name) })),
		]);
	});
}

function renameAll(renames: { from: string; to: string }[]): void {
	const done: typeof renames = [];

	try {
		for (const rename of renames) {
			fs.renameSync(rename.from, rename.to);
			done.push(rename);
		}
	} catch (error) {
		done.toReversed().forEach(({ from, to }) => fs.renameSync(to, from));

		throw error;
	}
}

function playerFolders(root: string): string[] {
	return fs.existsSync(root) ? fs.readdirSync(root).filter((name) => PLAYER_FOLDER.test(name)) : [];
}

// from is undefined for empty memory. The temporary folder never stays.
function copyPlayers(from: string | undefined, temporary: string, finish: (temporary: string) => void): void {
	try {
		fs.rmSync(temporary, { recursive: true, force: true });
		fs.mkdirSync(temporary, { recursive: true });

		if (from !== undefined) {
			playerFolders(from).forEach((name) => fs.cpSync(path.join(from, name), path.join(temporary, name), { recursive: true }));
		}

		finish(temporary);
	} finally {
		fs.rmSync(temporary, { recursive: true, force: true, ...RETRIES });
	}
}
