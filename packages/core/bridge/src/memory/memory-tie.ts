// Which save the agents' memory is for: docs/design/memory.md#files-on-disk

import fs from "node:fs";
import path from "node:path";
import { z } from "zod";
import { replaceFile } from "../files/replace-file.js";

const FILE = "checkpoint.json";

// A change bumps it and adds a migration: docs/design/versioning.md
const SCHEMA_VERSION = 1;

const TIE = z.object({
	next: z.string().describe("The checkpoint ID of the save that will take this memory."),
	snapshot: z.string().optional().describe("The ID of the last snapshot that was made of this memory, or that it was restored from. Left out when it has none."),
});

const TIE_FILE = z.strictObject({ schemaVersion: z.literal(SCHEMA_VERSION), ...TIE.shape });

export type MemoryTie = z.infer<typeof TIE>;

// A file it can't read fits no game, as a missing one does.
export function readTie(root: string): MemoryTie | undefined {
	try {
		const { next, snapshot } = TIE_FILE.parse(JSON.parse(fs.readFileSync(path.join(root, FILE), "utf8")));

		return { next, snapshot };
	} catch {
		return undefined;
	}
}

export function writeTie(root: string, tie: MemoryTie): void {
	replaceFile(path.join(root, FILE), `${JSON.stringify({ schemaVersion: SCHEMA_VERSION, ...tie })}\n`);
}
