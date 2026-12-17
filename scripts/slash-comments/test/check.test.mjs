// Tests for check.mjs.

import { describe, expect, test } from "vitest";
import { checkComments, findComments } from "../src/check.mjs";

const files = new Set(["docs/findings/game-api.md"]);
const docs = { exists: (p) => files.has(p) };

describe("findComments", () => {
	test("reads line comments and block comments that start their line", () => {
		expect(findComments(["// a", "fn x() {}", "/* b", "c */"])).toEqual([
			{ start: 1, end: 1, text: " a" },
			{ start: 3, end: 4, text: " b c " },
		]);
	});

	test("skips a comment after code and a block comment with code after it", () => {
		expect(findComments(["let a = 1; // a", "/* b */ a {}"])).toEqual([]);
	});

	test("skips a block comment that never closes", () => {
		expect(findComments(["/* a", "b"])).toEqual([]);
	});
});

describe("checkComments", () => {
	test("passes one-line comments with gaps between them", () => {
		expect(checkComments({ "a.rs": "// a\nfn x() {}\n/* b */\n" }, docs)).toEqual({ lines: [], exitCode: 0 });
	});

	test("names the first line of a block over one line", () => {
		const { lines, exitCode } = checkComments({ "a.css": "a {}\n/* one\n   two */\n" }, docs);

		expect(lines).toEqual(["a.css:2: comment block is 2 lines, over 1"]);
		expect(exitCode).toBe(1);
	});

	test("joins touching line comments into one block", () => {
		expect(checkComments({ "a.rs": "// one\r\n// two\r\n" }, docs).lines).toEqual(["a.rs:1: comment block is 2 lines, over 1"]);
	});

	test("fails a comment over 80 columns, counting a tab as 4", () => {
		expect(checkComments({ "a.rs": `\t// ${"a".repeat(74)}\n` }, docs).lines).toEqual(["a.rs:1: comment is 81 columns, over 80"]);
	});

	test("runs the shared text rules", () => {
		expect(checkComments({ "a.rs": "// copied from line 12\n" }, docs).lines).toHaveLength(1);
	});

	test("fails a doc path that doesn't exist", () => {
		expect(checkComments({ "a.css": "/* Feed: docs/findings/old.md */\n" }, docs).lines).toEqual(["a.css:1: docs/findings/old.md does not exist"]);
	});
});
