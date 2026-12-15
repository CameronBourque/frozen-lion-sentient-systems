// Tests for control/console/layout.ts: the full-screen console's rows at
// several sizes, with log lines, a drawing, wide characters, and a footer that
// wraps.

import { describe, expect, test } from "vitest";
import { type PaneBody, type Screen, layoutScreen } from "../../../src/control/console/layout.js";
import type { PaneLine } from "../../../src/control/console/pane.js";

const log = (...texts: string[]): PaneBody => ({ kind: "log", lines: texts.map((text) => ({ text, level: "log" })) });

function screen(body: PaneBody, keys = ["[q] Quit"], header = ["status"]): Screen {
	return { header, keys, body };
}

const texts = (rows: PaneLine[]): string[] => rows.map(({ text }) => text);

describe("layoutScreen", () => {
	test("puts the header at the top, the footer at the bottom, and blank rows above too few log lines", () => {
		expect(texts(layoutScreen(screen(log("one", "two")), { columns: 20, rows: 6 }))).toEqual(["status", "", "", "one", "two", "[q] Quit"]);
	});

	test("shows the newest log rows that fit, from a line cut at the pane's top", () => {
		expect(texts(layoutScreen(screen(log("old", "abcdef", "new"), [], []), { columns: 3, rows: 2 }))).toEqual(["def", "new"]);
	});

	test("lays out the same screen again at each size", () => {
		const shown = screen(log("first line", "second line"), ["[s] Start", "[q] Quit"], ["Sentient Systems   idle"]);

		expect(texts(layoutScreen(shown, { columns: 80, rows: 4 }))).toEqual(["Sentient Systems   idle", "first line", "second line", "[s] Start   [q] Quit"]);
		expect(texts(layoutScreen(shown, { columns: 12, rows: 6 }))).toEqual(["Sentient Sys", "tems   idle", "first line", "second line", "[s] Start", "[q] Quit"]);
	});

	test("wraps a wide character that doesn't fit at a row's end onto the next row", () => {
		expect(texts(layoutScreen(screen(log("日本語"), [], []), { columns: 5, rows: 2 }))).toEqual(["日本", "語"]);
	});

	test("splits a line at its line breaks", () => {
		expect(texts(layoutScreen(screen(log("one\ntwo")), { columns: 20, rows: 4 }))).toEqual(["status", "one", "two", "[q] Quit"]);
	});

	test("keeps each line's level on its wrapped rows", () => {
		const body: PaneBody = { kind: "log", lines: [{ text: "abcdef", level: "warn" }] };

		expect(layoutScreen(screen(body, [], []), { columns: 3, rows: 2 })).toEqual([{ text: "abc", level: "warn" }, { text: "def", level: "warn" }]);
	});

	test("puts a drawing at the pane's top, with blank rows below", () => {
		expect(texts(layoutScreen(screen({ kind: "drawing", lines: ["Model", "> a"] }), { columns: 20, rows: 5 }))).toEqual(["status", "Model", "> a", "", "[q] Quit"]);
	});

	test("cuts a drawing taller than the pane at the pane's bottom", () => {
		expect(texts(layoutScreen(screen({ kind: "drawing", lines: ["Model", "> a", "  b"] }), { columns: 20, rows: 4 }))).toEqual(["status", "Model", "> a", "[q] Quit"]);
	});

	test("breaks the footer between keys", () => {
		const keys = ["[x] Stop", "[space] Pause", "[q] Quit"];

		expect(texts(layoutScreen(screen(log(), keys, []), { columns: 24, rows: 2 }))).toEqual(["[x] Stop   [space] Pause", "[q] Quit"]);
	});

	test("wraps a key wider than a row on its own", () => {
		expect(texts(layoutScreen(screen(log(), ["[space] Pause"], []), { columns: 8, rows: 2 }))).toEqual(["[space] ", "Pause"]);
	});

	test("keeps the footer when the header and the footer leave no room", () => {
		expect(texts(layoutScreen(screen(log("one"), ["[q] Quit"], ["a", "b"]), { columns: 20, rows: 2 }))).toEqual(["b", "[q] Quit"]);
	});

	test("lays out no rows for a terminal with none", () => {
		expect(layoutScreen(screen(log("one")), { columns: 20, rows: 0 })).toEqual([]);
	});
});
