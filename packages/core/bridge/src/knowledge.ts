// Knowledge files: docs/design/knowledge-files.md

import fs from "node:fs";
import path from "node:path";

// Each key is a file's path in the knowledge folder, with forward slashes.
export type Knowledge = ReadonlyMap<string, string>;

// Also each asset key's start, which scripts/build-exe.mjs writes.
export const KNOWLEDGE_FOLDER = "knowledge";

export function knowledgeFromFolder(folder: string): Knowledge {
	const files = fs.readdirSync(folder, { recursive: true, withFileTypes: true }).filter((entry) => entry.isFile());

	return new Map(files.map((entry) => {
		const file = path.join(entry.parentPath, entry.name);

		return [path.relative(folder, file).split(path.sep).join("/"), fs.readFileSync(file, "utf8")];
	}));
}

// The executable can hold other assets, so only the folder's keys count.
export function knowledgeFromAssets(keys: string[], read: (key: string) => string): Knowledge {
	const prefix = `${KNOWLEDGE_FOLDER}/`;

	return new Map(keys.filter((key) => key.startsWith(prefix)).map((key) => [key.slice(prefix.length), read(key)]));
}
