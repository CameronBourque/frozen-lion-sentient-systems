// Tests: docs/design/core/bridge-window/console/full-screen/layout.md

import { describe, expect, test } from "vitest";
import { HEADER_ROWS, headerRows } from "../../../src/control/console/header.js";
import { type PaneBody, type Screen, layoutScreen } from "../../../src/control/console/layout.js";
import { FOLLOW, type ScreenRow } from "../../../src/control/console/pane-view.js";
import { type StatusSummary, summarize } from "../../../src/control/views/status-summary.js";
import { MENU_ROWS } from "../../../src/model/menu.js";
import { sessionStatus } from "../session-status.js";

const log = (...texts: string[]): PaneBody => ({ kind: "log", heading: [], labels: [], lines: texts.map((text, number) => ({ number, text, level: "log" })), view: FOLLOW });

// The header takes all its rows, so the pane just fits a menu.
const LINKS_DOWN = summarize(sessionStatus({ connection: "mcp", turn: undefined, game: "disconnected", modelWaits: [{ player: 1, playerName: "Dido", reason: "Overloaded.", nextCall: "2026-12-07T12:00:30.000Z" }] }));
const LINKS_UP = summarize(sessionStatus({ connection: "mcp", turn: undefined }));

function screen(body: PaneBody, keys = ["[q] Quit"], summary: StatusSummary = LINKS_DOWN): Screen {
	return { summary, keys, body };
}

const [SCROLL, OLDEST, NEWEST] = ["[pgup/pgdn] Scroll", "[home] Oldest", "[end] Newest"];
const SCROLLED = `${SCROLL}   ${OLDEST}`;

const texts = (rows: ScreenRow[]): string[] => rows.map(({ text }) => text);

// The header's rows at the width, with both links down.
const header = (columns: number): string[] => texts(headerRows(LINKS_DOWN, columns, HEADER_ROWS));

const blank = (count: number): string[] => Array<string>(count).fill("");

const fitting = (footer: number): number => HEADER_ROWS + MENU_ROWS + footer;

describe("layoutScreen", () => {
	test("puts the header at the top, the footer at the bottom, and blank rows above too few log lines", () => {
		expect(texts(layoutScreen(screen(log("one", "two")), { columns: 20, rows: fitting(1) }))).toEqual([...header(20), ...blank(MENU_ROWS - 2), "one", "two", "[q] Quit"]);
	});

	test("shows the newest log rows that fit, under a count of the lines above, over the labels of the pane's keys", () => {
		const newer = Array.from({ length: MENU_ROWS - 2 }, (_, index) => `${index}`);

		expect(texts(layoutScreen(screen(log("old", `${"x".repeat(SCROLLED.length)}def`, ...newer), []), { columns: SCROLLED.length, rows: fitting(0) }))).toEqual([...header(SCROLLED.length), "↑ 2 lines above", ...newer, SCROLLED]);
	});

	test("adds the labels of the pane's keys that act after the keys, and none while the lines fit", () => {
		const lines = Array.from({ length: MENU_ROWS }, (_, index) => `${index}`);

		expect(texts(layoutScreen(screen(log(...lines)), { columns: 80, rows: fitting(1) })).at(-1)).toBe("[q] Quit");
		expect(texts(layoutScreen(screen(log(...lines, "new")), { columns: 80, rows: fitting(1) })).at(-1)).toBe(`[q] Quit   ${SCROLLED}`);
	});

	test("leaves the lines that fit without the labels on their rows, when the labels take rows of their own", () => {
		const lines = Array.from({ length: MENU_ROWS }, (_, index) => `${index}`);

		expect(texts(layoutScreen(screen(log(...lines)), { columns: 20, rows: fitting(1) })).slice(-2)).toEqual([`${MENU_ROWS - 1}`, "[q] Quit"]);
		expect(texts(layoutScreen(screen(log(...lines, "new")), { columns: 20, rows: fitting(1) })).slice(-3)).toEqual(["[q] Quit", SCROLL, OLDEST]);
	});

	test("labels Home once the rows the labels take hide the oldest row", () => {
		const body: PaneBody = { kind: "log", heading: [], labels: [], lines: Array.from({ length: MENU_ROWS + 2 }, (_, number) => ({ number, text: `${number}`, level: "log" })), view: { kind: "held", line: MENU_ROWS - 1, below: 0 } };

		expect(texts(layoutScreen(screen(body), { columns: 20, rows: fitting(1) })).slice(-4)).toEqual(["[q] Quit", SCROLL, OLDEST, NEWEST]);
	});

	test("shows no labels when the labels read again at the pane they leave would leave it no rows", () => {
		const body: PaneBody = { kind: "log", heading: [], labels: [], lines: Array.from({ length: MENU_ROWS + 2 }, (_, number) => ({ number, text: `${number}`, level: "log" })), view: { kind: "held", line: MENU_ROWS - 1, below: 0 } };

		expect(texts(layoutScreen(screen(body, []), { columns: 5, rows: fitting(0) })).at(-1)).toBe("↓ 3 lines below");
	});

	test("leaves the label out when it would leave the pane no rows", () => {
		const lines = Array.from({ length: MENU_ROWS + 1 }, (_, index) => `${index}`);

		expect(texts(layoutScreen(screen(log(...lines), []), { columns: 1, rows: fitting(0) })).at(-1)).toBe(`${MENU_ROWS}`);
	});

	test("puts the heading over the lines, and the body's labels before the pane's", () => {
		const body: PaneBody = { kind: "log", heading: ["[Actions]  Notes"], labels: ["[tab] Lists"], lines: [{ number: 0, text: "one", level: "log" }], view: FOLLOW };

		expect(texts(layoutScreen(screen(body), { columns: 40, rows: fitting(1) }))).toEqual([...header(40), "[Actions]  Notes", ...blank(MENU_ROWS - 2), "one", "[q] Quit   [tab] Lists"]);
	});

	test("cuts a heading taller than the pane at the pane's bottom", () => {
		const body: PaneBody = { kind: "log", heading: Array.from({ length: MENU_ROWS + 1 }, (_, index) => `${index}`), labels: [], lines: [], view: FOLLOW };

		expect(texts(layoutScreen(screen(body), { columns: 40, rows: fitting(1) })).slice(-2)).toEqual([`${MENU_ROWS - 1}`, "[q] Quit"]);
	});

	test("lays out the same screen again at each size", () => {
		const shown = screen(log("first line", "second line"), ["[s] Start", "[q] Quit"]);

		expect(texts(layoutScreen(shown, { columns: 80, rows: fitting(1) }))).toEqual([...header(80), ...blank(MENU_ROWS - 2), "first line", "second line", "[s] Start   [q] Quit"]);
		expect(texts(layoutScreen(shown, { columns: 12, rows: fitting(2) }))).toEqual([...header(12), ...blank(MENU_ROWS - 2), "first line", "second line", "[s] Start", "[q] Quit"]);
	});

	test("wraps a wide character that doesn't fit at a row's end onto the next row", () => {
		expect(texts(layoutScreen(screen(log("日本語"), []), { columns: 5, rows: fitting(0) })).slice(-2)).toEqual(["日本", "語"]);
	});

	test("splits a line at its line breaks", () => {
		expect(texts(layoutScreen(screen(log("one\ntwo"), []), { columns: 20, rows: fitting(0) })).slice(-2)).toEqual(["one", "two"]);
	});

	test("keeps each line's level on its wrapped rows", () => {
		const body: PaneBody = { kind: "log", heading: [], labels: [], lines: [{ number: 0, text: "abcdef", level: "warn" }], view: FOLLOW };

		expect(layoutScreen(screen(body, []), { columns: 3, rows: fitting(0) }).slice(-2)).toEqual([{ text: "abc", level: "warn" }, { text: "def", level: "warn" }]);
	});

	test("puts a drawing at the pane's top, with blank rows below", () => {
		expect(texts(layoutScreen(screen({ kind: "drawing", render: () => ["Model", "> a"] }), { columns: 20, rows: fitting(1) }))).toEqual([...header(20), "Model", "> a", ...blank(MENU_ROWS - 2), "[q] Quit"]);
	});

	test("renders a drawing at the pane's height", () => {
		expect(texts(layoutScreen(screen({ kind: "drawing", render: (rows) => [`${rows} rows`] }, []), { columns: 20, rows: fitting(0) + 2 }))[HEADER_ROWS]).toBe(`${MENU_ROWS + 2} rows`);
	});

	test("cuts a drawing taller than the pane at the pane's bottom", () => {
		const lines = Array.from({ length: MENU_ROWS + 2 }, (_, index) => `${index}`);

		expect(texts(layoutScreen(screen({ kind: "drawing", render: () => lines }, []), { columns: 20, rows: fitting(0) }))).toEqual([...header(20), ...lines.slice(0, MENU_ROWS)]);
	});

	test("breaks the footer between keys", () => {
		const keys = ["[x] Stop", "[space] Pause", "[q] Quit"];

		expect(texts(layoutScreen(screen(log(), keys), { columns: 24, rows: fitting(2) })).slice(-2)).toEqual(["[x] Stop   [space] Pause", "[q] Quit"]);
	});

	test("wraps a key wider than a row on its own", () => {
		expect(texts(layoutScreen(screen(log(), ["[space] Pause"]), { columns: 8, rows: fitting(2) })).slice(-2)).toEqual(["[space] ", "Pause"]);
	});

	test("asks for a larger terminal, as a warning, when the pane can't fit a menu, and lays out once it can", () => {
		const small = screen(log("one"), ["[q] Quit"]);
		const text = `The terminal is too small for the console. Make it at least ${fitting(1)} rows tall, or wider.`;

		expect(layoutScreen(small, { columns: 120, rows: fitting(0) })).toEqual([{ text, level: "warn" }, ...blank(fitting(0) - 1).map((row) => ({ text: row, level: "log" }))]);
		expect(texts(layoutScreen(small, { columns: 120, rows: fitting(1) }))[0]).toBe(header(120)[0]);
	});

	test("counts the rows a narrow terminal wraps the footer into", () => {
		expect(texts(layoutScreen(screen(log(), ["[q] Quit"]), { columns: 3, rows: fitting(1) }))[0]).toBe("The");
	});

	test("counts the header's rows with every link down, and gives the pane the rows of the links that answer", () => {
		const rows = layoutScreen(screen(log("one"), ["[q] Quit"], LINKS_UP), { columns: 20, rows: fitting(1) });

		expect(texts(rows)).toEqual(["Sentient Systems", ...blank(fitting(1) - 3), "one", "[q] Quit"]);
	});

	test("puts the header's link rows under its row, as warnings", () => {
		expect(layoutScreen(screen(log()), { columns: 20, rows: fitting(1) }).slice(0, HEADER_ROWS).map(({ level }) => level)).toEqual(["log", "warn", "warn"]);
	});

	test("gives the agents that wait the rows a menu doesn't need", () => {
		const modelWaits = ["Dido", "Gorgo", "Trajan"].map((playerName, player) => ({ player, playerName, reason: "Overloaded.", nextCall: "2026-12-07T12:00:30.000Z" }));
		const waiting = screen(log(), undefined, summarize(sessionStatus({ modelWaits })));
		const warnings = (rows: number): number => layoutScreen(waiting, { columns: 80, rows }).filter(({ level }) => level === "warn").length;

		expect(warnings(fitting(1))).toBe(2);
		expect(warnings(fitting(1) + 1)).toBe(3);
		expect(warnings(fitting(1) + 9)).toBe(3);
	});

	test("cuts the line that asks for a larger terminal at the terminal's last row", () => {
		expect(texts(layoutScreen(screen(log("one")), { columns: 20, rows: 2 }))).toEqual(["The terminal is too ", "small for the consol"]);
	});

	test("lays out no rows for a terminal with none", () => {
		expect(layoutScreen(screen(log("one")), { columns: 20, rows: 0 })).toEqual([]);
	});
});
