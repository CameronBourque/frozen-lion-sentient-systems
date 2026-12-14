// Reads a game's log files back from a record, for the pages the bridge
// window loads as you scroll up through its feed.
// docs/design/core/bridge-window/page/feed/pages.md has the pages.

import fs from "node:fs/promises";
import { z } from "zod";
import { LOG_LEVELS } from "../log-levels.js";
import type { LogRecord, RecordPlace } from "../log.js";

// A page reads only the end of a file, so a long game's file isn't read whole
// for each page.
const CHUNK_BYTES = 64 * 1024;
const NEWLINE = 0x0a;

// The fields the feed reads. The logger writes every line, so a line that
// isn't a record is one a write cut short, and the page skips it.
const RECORD = z.looseObject({ time: z.string(), level: z.enum(LOG_LEVELS), event: z.string(), msg: z.string() });

interface PlacedRecord {
	record: LogRecord;
	place: RecordPlace;
}

// The lines that end before the end offset, newest first, with the offset
// where each starts. Reads back a chunk at a time, and carries the start of a
// line that began in an earlier chunk.
async function* linesBefore(file: string, end: number, chunkBytes: number): AsyncGenerator<{ line: Buffer; offset: number }> {
	const handle = await fs.open(file, "r");

	try {
		let position = end;
		let rest = Buffer.alloc(0);

		while (position > 0) {
			const size = Math.min(chunkBytes, position);
			const chunk = Buffer.alloc(size);

			position -= size;
			await handle.read(chunk, 0, size, position);

			const bytes = Buffer.concat([chunk, rest]);
			let stop = bytes.length;

			for (let newline = bytes.lastIndexOf(NEWLINE, stop - 1); stop > 0 && newline >= 0; newline = bytes.lastIndexOf(NEWLINE, stop - 1)) {
				if (newline + 1 < stop) {
					yield { line: bytes.subarray(newline + 1, stop), offset: position + newline + 1 };
				}

				stop = newline;
			}

			rest = bytes.subarray(0, stop);
		}

		if (rest.length > 0) {
			yield { line: rest, offset: 0 };
		}
	} finally {
		await handle.close();
	}
}

function parseRecord(line: Buffer): LogRecord | undefined {
	try {
		const parsed = RECORD.safeParse(JSON.parse(line.toString("utf8")));

		return parsed.success ? parsed.data as LogRecord : undefined;
	} catch {
		return undefined;
	}
}

// The newest records that keep takes before the offset in the last file,
// reading the files back to the first, at most count of them, oldest first.
// more says whether the files hold one older still.
export async function readBefore(files: string[], offset: number, keep: (record: LogRecord) => boolean, count: number, chunkBytes = CHUNK_BYTES): Promise<{ records: PlacedRecord[]; more: boolean }> {
	const found: PlacedRecord[] = [];

	for (const [index, file] of [...files].reverse().entries()) {
		const end = index === 0 ? offset : (await fs.stat(file)).size;

		for await (const { line, offset: start } of linesBefore(file, end, chunkBytes)) {
			const record = parseRecord(line);

			if (record !== undefined && keep(record)) {
				found.push({ record, place: { path: file, offset: start } });
			}

			if (found.length > count) {
				return { records: found.slice(0, count).reverse(), more: true };
			}
		}
	}

	return { records: found.reverse(), more: false };
}
