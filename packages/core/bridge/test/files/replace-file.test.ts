// Tests for files/replace-file.ts: a write that works, and what a failed write
// or rename leaves behind.

import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, expect, test } from "vitest";
import { replaceFile } from "../../src/files/replace-file.js";

let folder: string;
let file: string;

beforeEach(() => {
	folder = fs.mkdtempSync(path.join(os.tmpdir(), "replace-file-"));
	file = path.join(folder, "plan.md");
});

afterEach(() => {
	fs.rmSync(folder, { recursive: true, force: true });
});

test("replaces the file and leaves no temporary file", () => {
	fs.writeFileSync(file, "old");

	replaceFile(file, "new");

	expect(fs.readFileSync(file, "utf8")).toBe("new");
	expect(fs.readdirSync(folder)).toEqual(["plan.md"]);
});

test("makes the folder when it is missing", () => {
	const nested = path.join(folder, "player-0", "plan.md");

	replaceFile(nested, "new");

	expect(fs.readFileSync(nested, "utf8")).toBe("new");
});

test("keeps the old file whole when the write fails", () => {
	fs.writeFileSync(file, "old");
	// A folder where the temporary file goes makes the write fail.
	fs.mkdirSync(`${file}.tmp`);

	expect(() => replaceFile(file, "new")).toThrow();
	expect(fs.readFileSync(file, "utf8")).toBe("old");
});

test("removes the temporary file when the rename fails", () => {
	// A folder with a file in it can't be renamed over.
	fs.mkdirSync(file);
	fs.writeFileSync(path.join(file, "kept"), "");

	expect(() => replaceFile(file, "new")).toThrow();
	expect(fs.readdirSync(folder)).toEqual(["plan.md"]);
	expect(fs.readdirSync(file)).toEqual(["kept"]);
});
