// Tests of the feed pages: docs/design/core/bridge-window/page/feed/pages.md

import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { readBefore } from "../../src/control/feed-pages.js";
import type { LogRecord } from "../../src/log.js";

let folder: string;

beforeEach(() => {
	folder = fs.mkdtempSync(path.join(os.tmpdir(), "sentient-systems-"));
});

afterEach(() => {
	fs.rmSync(folder, { recursive: true, force: true });
});

const record = (event: string, msg: string): LogRecord => ({ time: "2026-12-14T15:00:00.000Z", level: "info", event, msg });

// Gives the file's path and the offset where each line starts.
function write(name: string, lines: string[]): { file: string; offsets: number[] } {
	const file = path.join(folder, name);
	const offsets: number[] = [];
	let size = 0;

	for (const line of lines) {
		offsets.push(size);
		size += Buffer.byteLength(`${line}\n`);
	}

	fs.writeFileSync(file, lines.map((line) => `${line}\n`).join(""));

	return { file, offsets };
}

const lines = (records: LogRecord[]): string[] => records.map((found) => JSON.stringify(found));
const all = (): boolean => true;
const msgs = (records: { record: LogRecord }[]): string[] => records.map(({ record: found }) => found.msg);

describe("readBefore", () => {
	test("gives the records before the offset, oldest first, with where each starts", async () => {
		const { file, offsets } = write("game.log", lines([record("line", "One"), record("line", "Zürich"), record("line", "Three")]));

		const { records, more } = await readBefore([file], offsets[2], all, 10);

		expect(msgs(records)).toEqual(["One", "Zürich"]);
		expect(records.map(({ place }) => place)).toEqual([{ path: file, offset: offsets[0] }, { path: file, offset: offsets[1] }]);
		expect(more).toBe(false);
	});

	test("reads back in chunks smaller than a line, with the same records", async () => {
		const { file, offsets } = write("game.log", lines([record("line", "One"), record("line", "Zürich"), record("line", "Three")]));

		const { records } = await readBefore([file], offsets[2], all, 10, 7);

		expect(msgs(records)).toEqual(["One", "Zürich"]);
		expect(records.map(({ place }) => place.offset)).toEqual(offsets.slice(0, 2));
	});

	test("reads each older file whole, back to the first", async () => {
		const first = write("first.log", lines([record("line", "One")]));
		const second = write("second.log", lines([record("line", "Two"), record("line", "Three")]));

		const { records } = await readBefore([first.file, second.file], second.offsets[1], all, 10);

		expect(msgs(records)).toEqual(["One", "Two"]);
		expect(records.map(({ place }) => place.path)).toEqual([first.file, second.file]);
	});

	test("gives only the records that keep takes", async () => {
		const { file } = write("game.log", lines([record("action", "Moved"), record("line", "Turn 3"), record("action", "Ended")]));

		const { records } = await readBefore([file], fs.statSync(file).size, ({ event }) => event === "action", 10);

		expect(msgs(records)).toEqual(["Moved", "Ended"]);
	});

	test("gives the newest count records, and says older ones are left", async () => {
		const { file } = write("game.log", lines(["One", "Two", "Three"].map((msg) => record("line", msg))));

		expect(await readBefore([file], fs.statSync(file).size, all, 2)).toMatchObject({ more: true });
		expect(msgs((await readBefore([file], fs.statSync(file).size, all, 2)).records)).toEqual(["Two", "Three"]);
		expect(await readBefore([file], fs.statSync(file).size, all, 3)).toMatchObject({ more: false });
	});

	test("skips a line that isn't a record", async () => {
		const { file } = write("game.log", ["{\"time\":\"2026-12", "[1]", JSON.stringify({ msg: "No event" }), ...lines([record("line", "Kept")])]);

		expect(msgs((await readBefore([file], fs.statSync(file).size, all, 10)).records)).toEqual(["Kept"]);
	});

	test("gives nothing before the first line, or from an empty file", async () => {
		const { file } = write("game.log", lines([record("line", "One")]));
		const empty = write("empty.log", []);

		expect(await readBefore([file], 0, all, 10)).toEqual({ records: [], more: false });
		expect(await readBefore([empty.file], 0, all, 10)).toEqual({ records: [], more: false });
	});
});
