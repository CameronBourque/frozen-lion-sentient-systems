// Tests for block-rule.mjs, the one-line comment rule.

import { describe, expect, test } from "vitest";
import { findLongBlocks } from "../src/block-rule.mjs";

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
