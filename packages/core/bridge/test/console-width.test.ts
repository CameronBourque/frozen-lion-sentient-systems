import { describe, expect, test } from "vitest";
import { cutLine, dropLastGrapheme, wrapLine } from "../src/console-width.js";

// The fewest columns that hold the line on one row. A wide character alone
// fits any width, so a test puts a narrow one before it.
function columns(line: string): number {
	let width = 1;

	while (wrapLine(line, width).length > 1) {
		width += 1;
	}

	return width;
}

describe("wrapLine", () => {
	test("leaves a line that fits whole, and an empty line as one empty row", () => {
		expect(wrapLine("abcd", 4)).toEqual(["abcd"]);
		expect(wrapLine("", 4)).toEqual([""]);
	});

	test("splits a line into rows of the width", () => {
		expect(wrapLine("abcdefghi", 4)).toEqual(["abcd", "efgh", "i"]);
	});

	test("counts one column for an ambiguous-width character such as U+2019", () => {
		expect(columns("can\u2019t")).toBe(5);
		expect(columns("1:05\u202fPM")).toBe(7);
		expect(wrapLine("can\u2019t stop", 5)).toEqual(["can\u2019t", " stop"]);
	});

	test("counts two columns for East Asian wide and full-width characters", () => {
		expect(columns("\u6587\u660e")).toBe(4);
		expect(columns("a\ud55c")).toBe(3);
		expect(columns("a\uff21")).toBe(3);
		expect(columns("a\u{20000}")).toBe(3);
	});

	test("counts two columns for an emoji, also one joined from several", () => {
		expect(columns("a\u{1f981}")).toBe(3);
		expect(columns("a\u{1f44d}\u{1f3fd}")).toBe(3);
		expect(columns("a\u{1f468}\u200d\u{1f469}\u200d\u{1f467}")).toBe(3);
		expect(columns("a\u2764\ufe0f")).toBe(3);
	});

	test("counts a pictograph without U+FE0F as one column", () => {
		expect(columns("a\u2764")).toBe(2);
	});

	test("counts no column for a combining mark or a control character", () => {
		expect(columns("ae\u0301")).toBe(2);
		expect(columns("a\u0301")).toBe(1);
		expect(columns("a\tb")).toBe(2);
	});

	test("counts each character of an alphabet outside the basic plane once", () => {
		expect(columns("\u{1d538}\u{1d539}\u{1d53a}\u{1d53b}")).toBe(4);
	});

	test("starts the next row with a wide character that doesn't fit", () => {
		expect(wrapLine("abc\u6587", 4)).toEqual(["abc", "\u6587"]);
		expect(wrapLine("\u6587\u660e\u6587", 4)).toEqual(["\u6587\u660e", "\u6587"]);
	});

	test("keeps a wide character on its own row when the width is 1", () => {
		expect(wrapLine("\u6587a", 1)).toEqual(["\u6587", "a"]);
	});

	test("keeps a combining mark with its letter", () => {
		expect(wrapLine("abce\u0301f", 4)).toEqual(["abce\u0301", "f"]);
	});

	test("leaves the line whole when the width is unknown or under 1", () => {
		expect(wrapLine("a".repeat(500), undefined)).toEqual(["a".repeat(500)]);
		expect(wrapLine("abc", 0)).toEqual(["abc"]);
	});
});

describe("dropLastGrapheme", () => {
	test("removes the last character, an emoji and an accented letter whole", () => {
		expect(dropLastGrapheme("$5")).toBe("$");
		expect(dropLastGrapheme("a\u{1f468}\u200d\u{1f469}\u200d\u{1f467}")).toBe("a");
		expect(dropLastGrapheme("ae\u0301")).toBe("a");
		expect(dropLastGrapheme("")).toBe("");
	});
});

describe("cutLine", () => {
	test("leaves a line that fits whole", () => {
		expect(cutLine("abc", 3)).toBe("abc");
	});

	test("cuts a longer line with an ellipsis at the last column", () => {
		expect(cutLine("abcdef", 4)).toBe("abc…");
	});

	test("leaves no half of a wide character before the ellipsis", () => {
		expect(cutLine("a日本語", 4)).toBe("a日…");
	});

	test("leaves out the ellipsis at a width with no room for it", () => {
		expect(cutLine("abc", 1)).toBe("a");
	});
});
