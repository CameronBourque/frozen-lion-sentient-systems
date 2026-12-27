// Mod link: packages/core/mod/README.md

import { execFileSync } from "node:child_process";
import os from "node:os";
import path from "node:path";
import { parseArgs } from "node:util";
import { findDocuments, REGISTRY_KEY, REGISTRY_VALUE } from "./documents.mjs";
import { linkMods, unlinkMods } from "./link.mjs";

const packages = path.resolve(import.meta.dirname, "../../../packages");

// Each name is the mod's folder in the game's Mods folder.
const mods = [
	{ name: "SentientSystemsCore", target: path.join(packages, "core/mod") },
	{ name: "SentientSystemsAgents", target: path.join(packages, "agents/mod") },
];

// Junctions and the registry are Windows only.
if (process.platform !== "win32") {
	console.error("link-mod runs on Windows only.");
	process.exit(1);
}

let remove;

try {
	remove = parseArgs({ options: { remove: { type: "boolean", default: false } } }).values.remove;
} catch (error) {
	console.error(`${error.message}\nUsage: npm run link-mod [-- --remove]`);
	process.exit(1);
}

const { documents, warnings } = findDocuments({
	readRegistry: () => execFileSync("reg", ["query", REGISTRY_KEY, "/v", REGISTRY_VALUE], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }),
	env: process.env,
	homedir: os.homedir(),
});

for (const warning of warnings) console.warn(`Warning: ${warning}`);

const { lines, exitCode } = remove ? unlinkMods({ documents, mods }) : linkMods({ documents, mods });

for (const line of lines) console.log(line);

process.exitCode = exitCode;
