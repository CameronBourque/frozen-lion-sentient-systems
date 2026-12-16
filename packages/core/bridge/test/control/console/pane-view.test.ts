// Tests for control/console/pane-view.ts: the pane's rows from each view, the
// rows that count the lines out of sight, and the moves and labels of the
// pane's keys.

import { describe, expect, test } from "vitest";
import { FOLLOW, type PaneView, moveView, paneLabels, viewRows } from "../../../src/control/console/pane-view.js";
import type { PaneLine } from "../../../src/control/console/pane.js";

// Lines numbered on from first, as a pane that dropped the lines before it
// keeps them.
const numbered = (texts: string[], first = 0): PaneLine[] => texts.map((text, index) => ({ number: first + index, text, level: "log" }));

const counted = (count: number, first = 0): PaneLine[] => numbered(Array.from({ length: count }, (_, index) => String(first + index)), first);

const held = (line: number, below = 0): PaneView => ({ kind: "held", line, below });

const texts = (lines: readonly PaneLine[], view: PaneView, columns: number, height: number): string[] => viewRows(lines, view, columns, height).map(({ text }) => text);

describe("viewRows", () => {
	test("follows the newest rows", () => {
		expect(texts(counted(10), FOLLOW, 20, 3)).toEqual(["↑ 8 lines above", "8", "9"]);
	});

	test("holds still at its line as newer lines come", () => {
		expect(texts(counted(10), held(5), 20, 3)).toEqual(["↑ 4 lines above", "4", "↓ 5 lines below"]);
		expect(texts(counted(13), held(5), 20, 3)).toEqual(["↑ 4 lines above", "4", "↓ 8 lines below"]);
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
		expect(texts(counted(10), held(1), 20, 4)).toEqual(["0", "1", "2", "↓ 7 lines below"]);
		expect(texts(numbered(["abcdef", "x", "y"]), held(0, 1), 3, 3)).toEqual(["abc", "def", "↓ 2 lines below"]);
	});

	test("holds the oldest line the pane keeps, from the top, once its line is dropped", () => {
		expect(texts(counted(10, 5), held(2), 20, 3)).toEqual(["5", "6", "↓ 8 lines below"]);
	});

	test("shows the same rows as following when it holds the newest line", () => {
		expect(texts(counted(10), held(9), 20, 3)).toEqual(texts(counted(10), FOLLOW, 20, 3));
	});

	test("counts one line, and stops counting at 999", () => {
		expect(texts(numbered(["abcdef", "x", "y"]), FOLLOW, 3, 3)[0]).toBe("↑ 1 line above");
		expect(texts(counted(1001), FOLLOW, 20, 3)[0]).toBe("↑ 999 lines above");
		expect(texts(counted(1002), FOLLOW, 20, 3)[0]).toBe("↑ 999+ lines above");
	});

	test("shows a line cut at the pane's edge, with no count row over it", () => {
		expect(texts(numbered(["abcdefghi", "x", "y"]), FOLLOW, 3, 4)).toEqual(["def", "ghi", "x", "y"]);
	});

	test("shows no count rows in a pane too short to keep a row of lines between them", () => {
		expect(texts(counted(10), held(5), 20, 2)).toEqual(["4", "5"]);
	});

	test("leaves blank rows above too few lines", () => {
		expect(texts(counted(2), held(0), 20, 4)).toEqual(["", "", "0", "1"]);
		expect(texts([], FOLLOW, 20, 2)).toEqual(["", ""]);
	});
});

describe("moveView", () => {
	test("PgUp puts the row above the top row of lines at the bottom row of lines, under the count rows", () => {
		const lines = counted(20);
		const up = moveView(lines, FOLLOW, "pageUp", 20, 5);

		expect(texts(lines, FOLLOW, 20, 5)).toEqual(["↑ 16 lines above", "16", "17", "18", "19"]);
		expect(up).toEqual(held(16));
		expect(texts(lines, up, 20, 5)).toEqual(["↑ 13 lines above", "13", "14", "15", "↓ 4 lines below"]);
		expect(moveView(lines, up, "pageUp", 20, 5)).toEqual(held(13));
	});

	test("PgDn puts the row below the bottom row of lines at the top row of lines, and follows again at the newest row", () => {
		const lines = counted(20);

		expect(moveView(lines, held(13), "pageDown", 20, 5)).toEqual(held(16));
		expect(moveView(lines, held(16), "pageDown", 20, 5)).toEqual(FOLLOW);
		expect(moveView(lines, held(17), "pageDown", 20, 5)).toEqual(FOLLOW);
	});

	test("PgUp near the top stops at a full pane from the oldest row", () => {
		expect(moveView(counted(6), FOLLOW, "pageUp", 20, 5)).toEqual(held(4));
		expect(moveView(counted(6), held(4), "pageUp", 20, 5)).toEqual(held(4));
		expect(texts(counted(6), held(4), 20, 5)).toEqual(["0", "1", "2", "3", "↓ 2 lines below"]);
	});

	test("Home shows the oldest rows, and End follows", () => {
		const home = moveView(counted(20), FOLLOW, "home", 20, 5);

		expect(texts(counted(20), home, 20, 5)).toEqual(["0", "1", "2", "3", "↓ 16 lines below"]);
		expect(moveView(counted(20), home, "end", 20, 5)).toEqual(FOLLOW);
	});

	test("moves by rows, so a page can end inside a wrapped line", () => {
		const lines = numbered(["abcdef", "x", "y"]);
		const once = moveView(lines, FOLLOW, "pageUp", 3, 1);
		const twice = moveView(lines, once, "pageUp", 3, 1);
		const thrice = moveView(lines, twice, "pageUp", 3, 1);

		expect([once, twice, thrice]).toEqual([held(1), held(0), held(0, 1)]);
		expect(texts(lines, thrice, 3, 1)).toEqual(["abc"]);
		expect(moveView(lines, thrice, "pageDown", 3, 3)).toEqual(FOLLOW);
	});

	test("leaves lines that fit following", () => {
		expect(moveView(counted(3), FOLLOW, "pageUp", 20, 3)).toEqual(FOLLOW);
		expect(moveView(counted(3), FOLLOW, "home", 20, 3)).toEqual(FOLLOW);
		expect(moveView([], FOLLOW, "pageUp", 20, 3)).toEqual(FOLLOW);
	});

	test("leaves the view as it is in a pane with no rows", () => {
		expect(moveView(counted(10), held(5), "home", 20, 0)).toEqual(held(5));
	});
});

describe("paneLabels", () => {
	const [scroll, oldest, newest] = ["[pgup/pgdn] Scroll", "[home] Oldest", "[end] Newest"];

	test("labels no key while the lines fit", () => {
		expect(paneLabels(counted(3), FOLLOW, 20, 3)).toEqual([]);
		expect(paneLabels([], FOLLOW, 20, 3)).toEqual([]);
		expect(paneLabels(counted(10), FOLLOW, 20, 0)).toEqual([]);
	});

	test("labels Home while rows are above the pane, and End while rows are below it", () => {
		expect(paneLabels(counted(10), FOLLOW, 20, 3)).toEqual([scroll, oldest]);
		expect(paneLabels(counted(10), held(5), 20, 3)).toEqual([scroll, oldest, newest]);
		expect(paneLabels(counted(10), held(2), 20, 3)).toEqual([scroll, newest]);
		expect(paneLabels(numbered(["abcdef"]), FOLLOW, 3, 1)).toEqual([scroll, oldest]);
	});
});
