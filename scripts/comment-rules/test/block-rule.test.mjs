// Tests for block-rule.mjs, the one-line comment rule and its allow list.

import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, expect, test } from "vitest";
import { checkBlocks, findLongBlocks, readAllowList } from "../src/block-rule.mjs";

const lines = (from, to) => Array.from({ length: to - from + 1 }, (_, i) => ({ start: from + i, end: from + i }));

describe("findLongBlocks", () => {
	test("lets through one-line comments with gaps between them", () => {
		expect(findLongBlocks([...lines(1, 1), ...lines(3, 3)])).toEqual([]);
	});

	test("names the first line and length of touching comments", () => {
		expect(findLongBlocks(lines(4, 6))).toEqual([{ line: 4, message: "comment block is 3 lines, over 1" }]);
	});

	test("counts every line of a block comment", () => {
		expect(findLongBlocks([{ start: 2, end: 3 }])).toHaveLength(1);
	});
});

describe("checkBlocks", () => {
	const allowed = new Set(["a.lua"]);

	test("skips a listed file that still has a long block", () => {
		expect(checkBlocks("a.lua", lines(1, 2), allowed)).toEqual([]);
	});

	test("asks to remove a listed file that passes", () => {
		expect(checkBlocks("a.lua", lines(1, 1), allowed)[0].message).toContain("remove it from");
	});

	test("checks a file that isn't listed", () => {
		expect(checkBlocks("b.lua", lines(1, 2), allowed)).toHaveLength(1);
	});
});

describe("readAllowList", () => {
	test("reads one path per line and skips blank lines", () => {
		const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "allow-")), "list.txt");

		fs.writeFileSync(file, "a.lua\r\nb.ts\n\n");
		expect(readAllowList(file)).toEqual(new Set(["a.lua", "b.ts"]));
	});

	test("reads the repo's list", () => {
		expect(readAllowList().size).toBeGreaterThan(0);
	});
});
