// Tests: docs/design/core/bridge-window/console/full-screen/feed-pane.md

import { describe, expect, test } from "vitest";
import { FOLLOW, type PaneLine, type PaneView, atOldest, moveView, paneLabels, viewRows } from "../../../src/control/console/pane-view.js";

// Numbered from first, as a pane that dropped older lines keeps them.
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

	test("finds its line by its number among numbers that skip, and holds the line after one that left", () => {
		const lines: PaneLine[] = [-2, -1, 0, 0.5, 1, 2, 3].map((number) => ({ number, text: String(number), level: "log" }));

		// The count rows cover the edge rows, as for any held line.
		expect(texts(lines, held(0.5), 20, 3)).toEqual(["↑ 2 lines above", "0", "↓ 4 lines below"]);
		expect(texts(lines, held(0.25), 20, 3)).toEqual(texts(lines, held(0.5), 20, 3));
		expect(texts(lines, held(9), 20, 3)).toEqual(texts(lines, FOLLOW, 20, 3));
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

describe("atOldest", () => {
	test("says whether a held view shows the oldest line's first row", () => {
		expect(atOldest(counted(10), held(2), 20, 3)).toBe(true);
		expect(atOldest(counted(10), held(3), 20, 3)).toBe(false);
		expect(atOldest(numbered(["abcdef", "x", "y"]), held(1), 3, 2)).toBe(false);
	});

	test("says no while it follows, with no lines, or in a pane with no rows", () => {
		expect(atOldest(counted(2), FOLLOW, 20, 3)).toBe(false);
		expect(atOldest([], held(0), 20, 3)).toBe(false);
		expect(atOldest(counted(10), held(2), 20, 0)).toBe(false);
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
