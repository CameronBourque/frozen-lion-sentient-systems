// Tests for control/console/layout.ts: the full-screen console's rows at
// several sizes, with log lines, a drawing, wide characters, a footer that
// wraps, and a terminal too small for a menu.

import { describe, expect, test } from "vitest";
import { type PaneBody, type Screen, layoutScreen } from "../../../src/control/console/layout.js";
import { FOLLOW, type ScreenRow } from "../../../src/control/console/pane-view.js";
import { MENU_ROWS } from "../../../src/model/menu.js";

const log = (...texts: string[]): PaneBody => ({ kind: "log", lines: texts.map((text, number) => ({ number, text, level: "log" })), view: FOLLOW });

function screen(body: PaneBody, keys = ["[q] Quit"], header = ["status"]): Screen {
	return { header, keys, body };
}

const [SCROLL, OLDEST, NEWEST] = ["[pgup/pgdn] Scroll", "[home] Oldest", "[end] Newest"];
const SCROLLED = `${SCROLL}   ${OLDEST}`;

const texts = (rows: ScreenRow[]): string[] => rows.map(({ text }) => text);

const blank = (count: number): string[] => Array<string>(count).fill("");

// The rows of the terminal for a pane that just fits a menu, under a header
// and over a footer of the rows given.
const fitting = (around: number): number => MENU_ROWS + around;

describe("layoutScreen", () => {
	test("puts the header at the top, the footer at the bottom, and blank rows above too few log lines", () => {
		expect(texts(layoutScreen(screen(log("one", "two")), { columns: 20, rows: fitting(2) }))).toEqual(["status", ...blank(MENU_ROWS - 2), "one", "two", "[q] Quit"]);
	});

	test("shows the newest log rows that fit, under a count of the lines above, over the labels of the pane's keys", () => {
		const newer = Array.from({ length: MENU_ROWS - 2 }, (_, index) => `${index}`);

		expect(texts(layoutScreen(screen(log("old", `${"x".repeat(SCROLLED.length)}def`, ...newer), [], []), { columns: SCROLLED.length, rows: fitting(0) }))).toEqual(["↑ 2 lines above", ...newer, SCROLLED]);
	});

	test("adds the labels of the pane's keys that act after the keys, and none while the lines fit", () => {
		const lines = Array.from({ length: MENU_ROWS }, (_, index) => `${index}`);

		expect(texts(layoutScreen(screen(log(...lines)), { columns: 80, rows: fitting(2) })).at(-1)).toBe("[q] Quit");
		expect(texts(layoutScreen(screen(log(...lines, "new")), { columns: 80, rows: fitting(2) })).at(-1)).toBe(`[q] Quit   ${SCROLLED}`);
	});

	test("leaves the lines that fit without the labels on their rows, when the labels take rows of their own", () => {
		const lines = Array.from({ length: MENU_ROWS }, (_, index) => `${index}`);

		expect(texts(layoutScreen(screen(log(...lines)), { columns: 20, rows: fitting(2) })).slice(-2)).toEqual([`${MENU_ROWS - 1}`, "[q] Quit"]);
		expect(texts(layoutScreen(screen(log(...lines, "new")), { columns: 20, rows: fitting(2) })).slice(-3)).toEqual(["[q] Quit", SCROLL, OLDEST]);
	});

	test("labels Home once the rows the labels take hide the oldest row", () => {
		const body: PaneBody = { kind: "log", lines: Array.from({ length: MENU_ROWS + 2 }, (_, number) => ({ number, text: `${number}`, level: "log" })), view: { kind: "held", line: MENU_ROWS - 1, below: 0 } };

		expect(texts(layoutScreen(screen(body), { columns: 20, rows: fitting(2) })).slice(-4)).toEqual(["[q] Quit", SCROLL, OLDEST, NEWEST]);
	});

	test("shows no labels when the labels read again at the pane they leave would leave it no rows", () => {
		const body: PaneBody = { kind: "log", lines: Array.from({ length: MENU_ROWS + 2 }, (_, number) => ({ number, text: `${number}`, level: "log" })), view: { kind: "held", line: MENU_ROWS - 1, below: 0 } };

		expect(texts(layoutScreen(screen(body, [], []), { columns: 5, rows: fitting(0) })).at(-1)).toBe("↓ 3 lines below");
	});

	test("leaves the label out when it would leave the pane no rows", () => {
		const lines = Array.from({ length: MENU_ROWS + 1 }, (_, index) => `${index}`);

		expect(texts(layoutScreen(screen(log(...lines), [], []), { columns: 1, rows: fitting(0) })).at(-1)).toBe(`${MENU_ROWS}`);
	});

	test("lays out the same screen again at each size", () => {
		const shown = screen(log("first line", "second line"), ["[s] Start", "[q] Quit"], ["Sentient Systems   idle"]);

		expect(texts(layoutScreen(shown, { columns: 80, rows: fitting(2) }))).toEqual(["Sentient Systems   idle", ...blank(MENU_ROWS - 2), "first line", "second line", "[s] Start   [q] Quit"]);
		expect(texts(layoutScreen(shown, { columns: 12, rows: fitting(4) }))).toEqual(["Sentient Sys", "tems   idle", ...blank(MENU_ROWS - 2), "first line", "second line", "[s] Start", "[q] Quit"]);
	});

	test("wraps a wide character that doesn't fit at a row's end onto the next row", () => {
		expect(texts(layoutScreen(screen(log("日本語"), [], []), { columns: 5, rows: fitting(0) })).slice(-2)).toEqual(["日本", "語"]);
	});

	test("splits a line at its line breaks", () => {
		expect(texts(layoutScreen(screen(log("one\ntwo"), [], []), { columns: 20, rows: fitting(0) })).slice(-2)).toEqual(["one", "two"]);
	});

	test("keeps each line's level on its wrapped rows", () => {
		const body: PaneBody = { kind: "log", lines: [{ number: 0, text: "abcdef", level: "warn" }], view: FOLLOW };

		expect(layoutScreen(screen(body, [], []), { columns: 3, rows: fitting(0) }).slice(-2)).toEqual([{ text: "abc", level: "warn" }, { text: "def", level: "warn" }]);
	});

	test("puts a drawing at the pane's top, with blank rows below", () => {
		expect(texts(layoutScreen(screen({ kind: "drawing", lines: ["Model", "> a"] }), { columns: 20, rows: fitting(2) }))).toEqual(["status", "Model", "> a", ...blank(MENU_ROWS - 2), "[q] Quit"]);
	});

	test("cuts a drawing taller than the pane at the pane's bottom", () => {
		const lines = Array.from({ length: MENU_ROWS + 2 }, (_, index) => `${index}`);

		expect(texts(layoutScreen(screen({ kind: "drawing", lines }, [], []), { columns: 20, rows: fitting(0) }))).toEqual(lines.slice(0, MENU_ROWS));
	});

	test("breaks the footer between keys", () => {
		const keys = ["[x] Stop", "[space] Pause", "[q] Quit"];

		expect(texts(layoutScreen(screen(log(), keys, []), { columns: 24, rows: fitting(2) })).slice(-2)).toEqual(["[x] Stop   [space] Pause", "[q] Quit"]);
	});

	test("wraps a key wider than a row on its own", () => {
		expect(texts(layoutScreen(screen(log(), ["[space] Pause"], []), { columns: 8, rows: fitting(2) })).slice(-2)).toEqual(["[space] ", "Pause"]);
	});

	test("asks for a larger terminal, as a warning, when the pane can't fit a menu, and lays out once it can", () => {
		const small = screen(log("one"), ["[q] Quit"], ["a", "b"]);
		const text = `The terminal is too small for the console. Make it at least ${fitting(3)} rows tall, or wider.`;

		expect(layoutScreen(small, { columns: 120, rows: fitting(2) })).toEqual([{ text, level: "warn" }, ...blank(fitting(2) - 1).map((row) => ({ text: row, level: "log" }))]);
		expect(texts(layoutScreen(small, { columns: 120, rows: fitting(3) }))[0]).toBe("a");
	});

	test("counts the rows a narrow terminal wraps the header and the footer into", () => {
		expect(texts(layoutScreen(screen(log(), ["[q] Quit"], ["status"]), { columns: 3, rows: fitting(2) }))[0]).toBe("The");
	});

	test("cuts the line that asks for a larger terminal at the terminal's last row", () => {
		expect(texts(layoutScreen(screen(log("one")), { columns: 20, rows: 2 }))).toEqual(["The terminal is too ", "small for the consol"]);
	});

	test("lays out no rows for a terminal with none", () => {
		expect(layoutScreen(screen(log("one")), { columns: 20, rows: 0 })).toEqual([]);
	});
});
