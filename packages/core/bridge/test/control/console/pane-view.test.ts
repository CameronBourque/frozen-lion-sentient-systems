// Tests for control/console/pane-view.ts: the pane's rows from a view that
// follows, one that holds a line, and one whose line the pane dropped.

import { describe, expect, test } from "vitest";
import { FOLLOW, type PaneView, viewRows } from "../../../src/control/console/pane-view.js";
import type { PaneLine } from "../../../src/control/console/pane.js";

// Lines numbered on from first, as a pane that dropped the lines before it
// keeps them.
const numbered = (texts: string[], first = 0): PaneLine[] => texts.map((text, index) => ({ number: first + index, text, level: "log" }));

const counted = (count: number, first = 0): PaneLine[] => numbered(Array.from({ length: count }, (_, index) => String(first + index)), first);

const held = (line: number, below = 0): PaneView => ({ kind: "held", line, below });

const texts = (lines: readonly PaneLine[], view: PaneView, columns: number, height: number): string[] => viewRows(lines, view, columns, height).map(({ text }) => text);

describe("viewRows", () => {
	test("follows the newest rows", () => {
		expect(texts(counted(10), FOLLOW, 20, 3)).toEqual(["7", "8", "9"]);
	});

	test("holds still at its line as newer lines come", () => {
		expect(texts(counted(10), held(5), 20, 3)).toEqual(["3", "4", "5"]);
		expect(texts(counted(13), held(5), 20, 3)).toEqual(["3", "4", "5"]);
	});

	test("leaves its line's rows below the pane", () => {
		expect(texts(numbered(["one", "abcdef", "two"]), held(1, 1), 3, 2)).toEqual(["one", "abc"]);
	});

	test("keeps its line's first row in the pane when a resize leaves the line fewer rows", () => {
		const lines = numbered(["one", "abcdef", "two"]);

		expect(texts(lines, held(1, 5), 3, 2)).toEqual(["one", "abc"]);
		expect(texts(lines, held(1, 5), 6, 2)).toEqual(["one", "abcdef"]);
	});

	test("fills from the oldest row when its line is near the top, with its rows below the pane next", () => {
		expect(texts(counted(10), held(1), 20, 4)).toEqual(["0", "1", "2", "3"]);
		expect(texts(numbered(["abcdef", "x", "y"]), held(0, 1), 3, 3)).toEqual(["abc", "def", "x"]);
	});

	test("holds the oldest line the pane keeps, from the top, once its line is dropped", () => {
		expect(texts(counted(10, 5), held(2), 20, 3)).toEqual(["5", "6", "7"]);
	});

	test("shows the same rows as following when it holds the newest line", () => {
		expect(texts(counted(10), held(9), 20, 3)).toEqual(texts(counted(10), FOLLOW, 20, 3));
	});

	test("leaves blank rows above too few lines", () => {
		expect(texts(counted(2), held(0), 20, 4)).toEqual(["", "", "0", "1"]);
		expect(texts([], FOLLOW, 20, 2)).toEqual(["", ""]);
	});
});
