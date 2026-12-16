// Tests for control/console/full-screen.ts: what the full screen writes as it
// opens, as lines, status changes, and questions come, and as it is left.

import fs from "node:fs";
import { describe, expect, test, vi } from "vitest";
import { openFullScreen, processScreenOutput } from "../../../src/control/console/full-screen.js";
import { HEADER_ROWS } from "../../../src/control/console/header.js";
import { createPane } from "../../../src/control/console/pane.js";
import type { RunStatus } from "../../../src/control/runs.js";
import { MENU_ROWS, askMenu } from "../../../src/model/menu.js";
import { fakeTerminal } from "../../model/fake-terminal.js";
import { runStatus } from "../run-status.js";

// The header's row, and the line console's header, which prints at the exit.
const ROW = "Sentient Systems   model-a   running   turn 42   0 turns   0 tokens";
const LINE_HEADER = ["Sentient Systems   model-a   running   turn 42", "Session spend: 0 tokens"];
const KEYS = "[x] Stop   [space] Pause   [l] Limits   [q] Quit";
// The header with both links down, a pane that just fits a menu, and the
// footer.
const ROWS = HEADER_ROWS + MENU_ROWS + 1;
// The pane's rows while both links answer.
const PANE = ROWS - 2;

const blank = (count: number): string[] => Array<string>(count).fill("");

// A full screen on a fake output, over a pane and a control whose status the
// test changes, and a size the test can resize. height is the rows it opens
// at.
function opening(lines: string[] = [], height = ROWS) {
	const pane = createPane();
	const written: string[] = [];
	const atExit: string[] = [];
	let status = runStatus();
	const listeners = new Set<(changed: RunStatus) => void>();
	const resized = new Set<() => void>();
	let size = { columns: 80, rows: height };

	lines.forEach((line) => pane.add(line));

	const control = {
		status: () => status,
		onStatus: (listener: (changed: RunStatus) => void) => {
			listeners.add(listener);

			return () => listeners.delete(listener);
		},
	};
	const result = openFullScreen(pane, control, {
		write: (text) => written.push(text),
		writeAtExit: (text) => atExit.push(text),
		size: () => size,
		onResize: (listener) => {
			resized.add(listener);

			return () => resized.delete(listener);
		},
	});

	const resize = (rows: number): void => {
		size = { columns: 80, rows };
		resized.forEach((listener) => listener());
	};

	const change = (changes: Partial<RunStatus>): void => {
		status = runStatus(changes);
		listeners.forEach((listener) => listener(status));
	};

	// The rows of the last draw: the text after each row's clear, up to the
	// next row's position.
	const rows = (): string[] => (written.at(-1) ?? "").split("\x1b[2K").slice(1).map((part) => part.endsWith(";1H") ? part.slice(0, part.lastIndexOf("\x1b[")) : part);

	return { result, pane, written, atExit, change, resize, rows };
}

// A full screen that opened, at a size that fits a menu.
function opened(lines: string[] = []) {
	const { result, ...rest } = opening(lines);

	if (!result.ok) {
		throw new Error("The full screen didn't open");
	}

	return { screen: result.screen, ...rest };
}

describe("openFullScreen", () => {
	test("refuses a terminal too small for a menu, with the rows it needs, and writes nothing", () => {
		const { result, written, atExit } = opening(["one"], ROWS - 1);

		expect(result).toEqual({ ok: false, needed: ROWS });
		expect(written).toEqual([]);
		expect(atExit).toEqual([]);
	});

	test("opens on a terminal that just fits a menu", () => {
		expect(opening(["one"], ROWS).result.ok).toBe(true);
	});

	test("enters the alternate screen with the cursor hidden, then draws the header, the lines from before it opened, and the keys", () => {
		const { written, rows } = opened(["one", "two"]);

		expect(written[0]).toBe("\x1b[?1049h\x1b[?25l");
		expect(rows()).toEqual([ROW, ...blank(PANE - 2), "one", "two", KEYS]);
	});

	test("writes each row at its own row, from the top", () => {
		const { written } = opened(["one"]);

		expect(written[1].startsWith("\x1b[1;1H\x1b[2KSentient Systems")).toBe(true);
		expect(written[1]).toContain(`\x1b[${ROWS};1H\x1b[2K${KEYS}`);
	});

	test("draws again on each new line", () => {
		const { pane, rows } = opened(["one", "two"]);

		pane.add("three");

		expect(rows()).toEqual([ROW, ...blank(PANE - 3), "one", "two", "three", KEYS]);
	});

	test("draws again on each status change", () => {
		const { change, rows } = opened();

		change({ phase: "paused" });

		expect(rows()[0]).toBe("Sentient Systems   model-a   paused   turn 42   0 turns   0 tokens");
		expect(rows().at(-1)).toContain("[space] Resume");
	});

	test("draws a row for each link that is down under the header's row, in the warning colour, and takes it from the pane", () => {
		const { change, rows } = opened(["one"]);

		change({ game: "disconnected" });

		expect(rows()).toEqual([ROW, "\x1b[33mCan't reach the game. The bridge connects again once the game is running.\x1b[39m", ...blank(PANE - 2), "one", KEYS]);
	});

	test("colours warnings and errors, and leaves other lines as they are", () => {
		const { pane, rows } = opened();

		pane.add("careful", "warn");
		pane.add("broken", "error");

		expect(rows().slice(-3, -1)).toEqual(["\x1b[33mcareful\x1b[39m", "\x1b[31mbroken\x1b[39m"]);
	});

	test("puts a question's drawing in the pane with no keys, and brings the lines and the keys back on showLog", () => {
		const { screen, rows } = opened(["one"]);
		const drawing = screen.drawing();

		drawing.draw(() => ["Model", "> a"]);
		expect(rows()).toEqual([ROW, "Model", "> a", ...blank(ROWS - 3)]);

		drawing.close();
		screen.showLog();
		expect(rows()).toEqual([ROW, ...blank(PANE - 1), "one", KEYS]);
	});

	test("keeps a closed question in the pane until the next one draws, while lines and status changes come", () => {
		const { screen, pane, change, rows } = opened(["one"]);
		const first = screen.drawing();

		first.draw(() => ["Provider", "> a"]);
		first.close();
		pane.add("loading models");
		change({ phase: "paused" });
		expect(rows().slice(1, 3)).toEqual(["Provider", "> a"]);
		expect(rows()).not.toContain(KEYS);

		screen.drawing().draw(() => ["Model", "> b"]);
		expect(rows().slice(1, 3)).toEqual(["Model", "> b"]);
	});

	test("keeps an open drawing in the pane on showLog", () => {
		const { screen, rows } = opened(["one"]);

		screen.drawing().draw(() => ["Limits"]);
		screen.showLog();

		expect(rows()[1]).toBe("Limits");
	});

	test("shows the newest of the open drawings, and the one under it once it closes", () => {
		const { screen, rows } = opened();
		const under = screen.drawing();
		const over = screen.drawing();

		under.draw(() => ["under"]);
		over.draw(() => ["over"]);
		expect(rows()[1]).toBe("over");

		over.close();
		expect(rows()[1]).toBe("under");
	});

	test("draws again at the new size on each resize, and asks for a larger terminal while a menu wouldn't fit", () => {
		const { pane, resize, rows } = opened(["one"]);

		resize(ROWS + 2);
		expect(rows()).toEqual([ROW, ...blank(PANE + 1), "one", KEYS]);

		resize(ROWS - 1);
		expect(rows()[0]).toContain("The terminal is too small");
		expect(rows()).toHaveLength(ROWS - 1);

		resize(ROWS);
		pane.add("two");
		expect(rows()).toEqual([ROW, ...blank(PANE - 2), "one", "two", KEYS]);
	});

	test("fills the pane with a long menu at each size, and pages by the window that shows", async () => {
		const { screen, resize, rows } = opened();
		const terminal = { ...fakeTerminal(), drawing: screen.drawing };
		const labels = Array.from({ length: 25 }, (_, index) => `item ${index}`);
		const answer = askMenu("Pick", labels, 0, terminal);
		// The pane takes every row under the header's row, less the heading
		// and the more markers.
		const window = ROWS - 1 - 3;

		expect(rows()).toEqual([ROW, "Pick (arrow keys, then Enter)", "", "> item 0", ...labels.slice(1, window).map((label) => `  ${label}`), `  ↓ ${labels.length - window} rows below`]);

		resize(ROWS + 4);
		expect(rows().at(-2)).toBe(`  item ${window + 3}`);

		terminal.press({ name: "pagedown" });
		terminal.press({ name: "return" });
		expect(await answer).toBe(window + 4);
	});

	test("takes PgUp, PgDn, Home, and End, and no other key", () => {
		const { screen } = opened();

		expect(["pageup", "pagedown", "home", "end"].map((name) => typeof screen.paneKey(name))).toEqual(Array<string>(4).fill("function"));
		expect(screen.paneKey("q")).toBeUndefined();
	});

	test("PgUp holds the lines still as new ones come, with the scroll label after the keys and the counts at the pane's edges, and End follows again", () => {
		const lines = Array.from({ length: 20 }, (_, index) => `${index}`);
		const { screen, pane, rows } = opened(lines);
		// The pane's rows, between the header's row and the footer's two rows.
		const paneRows = (): string[] => rows().slice(1, -2);

		expect(rows().slice(-2)).toEqual([`${KEYS}   [pgup/pgdn] Scroll`, "[home] Oldest"]);
		expect(paneRows()).toEqual(["↑ 12 lines above", ...lines.slice(12)]);

		screen.paneKey("pageup")?.();
		pane.add("new");
		expect(paneRows()).toEqual(["↑ 5 lines above", ...lines.slice(5, 12), "↓ 9 lines below"]);
		expect(rows().at(-1)).toBe("[home] Oldest   [end] Newest");

		screen.paneKey("end")?.();
		expect(paneRows().at(-1)).toBe("new");
	});

	test("keeps the lines' view under a question's drawing", () => {
		const lines = Array.from({ length: 20 }, (_, index) => `${index}`);
		const { screen, rows } = opened(lines);

		const drawing = screen.drawing();

		screen.paneKey("home")?.();
		drawing.draw(() => ["Limits"]);
		expect(rows()[1]).toBe("Limits");

		drawing.close();
		screen.showLog();
		expect(rows()[1]).toBe("0");
	});

	test("moves nothing while the terminal is too small for the pane", () => {
		const lines = Array.from({ length: 20 }, (_, index) => `${index}`);
		const { screen, resize, rows } = opened(lines);

		resize(ROWS - 1);
		screen.paneKey("home")?.();
		resize(ROWS);
		expect(rows()[1]).toBe("↑ 12 lines above");
	});

	test("leaves the screen once, at once, and draws nothing after", () => {
		const { screen, pane, change, resize, written, atExit } = opened();
		const drawing = screen.drawing();
		const before = written.length;

		screen.leave();
		screen.leave();
		pane.add("late");
		change({ phase: "paused" });
		resize(ROWS + 1);
		drawing.draw(() => ["late"]);
		drawing.close();

		expect(atExit).toEqual(["\x1b[?25h\x1b[?1049l"]);
		expect(written).toHaveLength(before);
	});

	test("on close, leaves, then prints the last header and the lines after, once", () => {
		const { screen, atExit } = opened();

		screen.close(["Log file: bridge.log"]);
		screen.close(["Log file: bridge.log"]);

		expect(atExit).toEqual(["\x1b[?25h\x1b[?1049l", `${[...LINE_HEADER, "Log file: bridge.log"].join("\n")}\n`]);
	});

	test("after a leave, as an uncaught error does, close still prints the last lines", () => {
		const { screen, atExit } = opened();

		screen.leave();
		screen.close([]);

		expect(atExit).toEqual(["\x1b[?25h\x1b[?1049l", `${LINE_HEADER.join("\n")}\n`]);
	});
});

describe("processScreenOutput", () => {
	test("draws on the process's output, writes at once at exit, and measures the terminal", () => {
		const write = vi.spyOn(process.stdout, "write").mockReturnValue(true);
		const writeSync = vi.spyOn(fs, "writeSync").mockReturnValue(0);
		const output = processScreenOutput();

		output.write("drawn");
		output.writeAtExit("left");

		expect(write).toHaveBeenCalledWith("drawn");
		expect(writeSync).toHaveBeenCalledWith(process.stdout.fd, "left");
		expect(output.size()).toEqual({ columns: process.stdout.columns, rows: process.stdout.rows });
		write.mockRestore();
		writeSync.mockRestore();
	});

	test("calls the listener on each resize of the process's output until it stops", () => {
		const listener = vi.fn();
		const stop = processScreenOutput().onResize(listener);

		process.stdout.emit("resize");
		stop();
		process.stdout.emit("resize");

		expect(listener).toHaveBeenCalledOnce();
	});
});
