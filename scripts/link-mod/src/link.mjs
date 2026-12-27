// Mod link: packages/core/mod/README.md

import fs from "node:fs";
import path from "node:path";

// The game's folder under Documents. The game makes it on its first start.
export const gameFolder = (documents) => path.join(documents, "My Games", "Sid Meier's Civilization VI");

const linkPath = (documents, name) => path.join(gameFolder(documents), "Mods", name);

// Windows paths ignore case, so C:\Users and c:\users are the same folder.
export function samePath(a, b, platform = process.platform) {
	if (platform !== "win32") return path.resolve(a) === path.resolve(b);

	return path.win32.resolve(a).toLowerCase() === path.win32.resolve(b).toLowerCase();
}

function linkMod({ documents, name, target }) {
	const link = linkPath(documents, name);
	// lstat sees the link itself; Node reports a junction as a symbolic link.
	const stat = fs.lstatSync(link, { throwIfNoEntry: false });

	if (stat?.isSymbolicLink()) {
		const current = fs.readlinkSync(link);

		if (samePath(current, target)) return { line: `${link} already links to ${target}.`, exitCode: 0 };

		return { line: `${link} links to ${current}, not this checkout. Not changing it.`, exitCode: 1 };
	}

	if (stat) return { line: `${link} is a real folder, not a link. Not changing it.`, exitCode: 1 };

	// The game makes Mods only when you first add a mod.
	fs.mkdirSync(path.dirname(link), { recursive: true });
	fs.symlinkSync(target, link, "junction");

	return { line: `Linked ${link} to ${target}.`, exitCode: 0 };
}

// Removes only a link, so a real folder is never deleted.
function unlinkMod({ documents, name }) {
	const link = linkPath(documents, name);
	const stat = fs.lstatSync(link, { throwIfNoEntry: false });

	if (!stat) return { line: `${link} doesn't exist. Nothing to remove.`, exitCode: 0 };

	if (!stat.isSymbolicLink()) return { line: `${link} is a real folder, not a link. Not removing it.`, exitCode: 1 };

	// unlink removes the junction and leaves the folder it points at alone.
	fs.unlinkSync(link);

	return { line: `Removed ${link}.`, exitCode: 0 };
}

// Runs on every mod, even after one fails.
function forEachMod(change, { documents, mods }) {
	const results = mods.map((mod) => change({ documents, ...mod }));

	return { lines: results.map(({ line }) => line), exitCode: Math.max(...results.map(({ exitCode }) => exitCode)) };
}

export function linkMods({ documents, mods }) {
	const game = gameFolder(documents);

	// A missing game folder likely means the wrong Documents, so don't guess.
	if (!fs.existsSync(game)) return { lines: [`${game} doesn't exist. Start the game once, then run this again.`], exitCode: 1 };

	return forEachMod(linkMod, { documents, mods });
}

export const unlinkMods = ({ documents, mods }) => forEachMod(unlinkMod, { documents, mods });
