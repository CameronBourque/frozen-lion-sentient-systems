// Tests for model/menu.ts: the window that scrolls, the lines it draws, and
// the keys that answer it, through a fake terminal.

import { describe, expect, test, vi } from "vitest";
import { MENU_ROWS, WINDOW_SIZE, askMenu, closeKeys, askText, countText, fitMenu, lineDrawing, menuLines, moveMenu, processLineDrawing, processTerminal, screenRows, startMenu, terminalAsk, terminalAskText, textLines, typedText, windowSize } from "../../src/model/menu.js";
import { fakeTerminal } from "./fake-terminal.js";

const LONG = Array.from({ length: 25 }, (_, index) => `item ${index}`);

describe("startMenu", () => {
	test("starts on the choice, with the window at the top until it is fitted", () => {
		expect(startMenu(25, 20)).toEqual({ selected: 20, top: 0 });
	});

	test("keeps a choice out of range inside the list", () => {
		expect(startMenu(25, -1)).toEqual({ selected: 0, top: 0 });
		expect(startMenu(5, 9)).toEqual({ selected: 4, top: 0 });
	});
});

describe("windowSize", () => {
	test("shows every row that fits under the heading", () => {
		expect(windowSize(2, MENU_ROWS)).toBe(2);
		expect(windowSize(MENU_ROWS - 1, MENU_ROWS)).toBe(MENU_ROWS - 1);
	});

	test("leaves rows for the more markers when the rows don't fit", () => {
		expect(windowSize(MENU_ROWS, MENU_ROWS)).toBe(WINDOW_SIZE);
		expect(windowSize(25, 20)).toBe(17);
	});

	test("keeps one row in a drawing too short for the markers", () => {
		expect(windowSize(25, 2)).toBe(1);
	});
});

describe("fitMenu", () => {
	test("scrolls to show a choice further down", () => {
		expect(fitMenu(startMenu(25, 20), 25, WINDOW_SIZE)).toEqual({ selected: 20, top: 20 - WINDOW_SIZE + 1 });
	});

	test("keeps a window that grows full, with no blank rows below the last", () => {
		expect(fitMenu({ selected: 24, top: 20 }, 25, 10)).toEqual({ selected: 24, top: 15 });
	});

	test("keeps the choice in a window that shrinks", () => {
		expect(fitMenu({ selected: 24, top: 15 }, 25, WINDOW_SIZE)).toEqual({ selected: 24, top: 20 });
	});
});

describe("moveMenu", () => {
	test("moves within the window without scrolling", () => {
		expect(moveMenu({ selected: 2, top: 0 }, 25, 1, WINDOW_SIZE)).toEqual({ selected: 3, top: 0 });
	});

	test("scrolls down past the bottom row", () => {
		expect(moveMenu({ selected: WINDOW_SIZE - 1, top: 0 }, 25, 1, WINDOW_SIZE)).toEqual({ selected: WINDOW_SIZE, top: 1 });
	});

	test("scrolls up past the top row", () => {
		expect(moveMenu({ selected: 5, top: 5 }, 25, -1, WINDOW_SIZE)).toEqual({ selected: 4, top: 4 });
	});

	test("stops at either end", () => {
		expect(moveMenu({ selected: 0, top: 0 }, 25, -1, WINDOW_SIZE)).toEqual({ selected: 0, top: 0 });
		expect(moveMenu({ selected: 3, top: 0 }, 25, Infinity, WINDOW_SIZE)).toEqual({ selected: 24, top: 25 - WINDOW_SIZE });
	});
});

describe("countText", () => {
	test("counts the units out of sight on each side, one in the singular, and caps the count", () => {
		expect(countText(1, "row", false)).toBe("↑ 1 row above");
		expect(countText(3, "row", true)).toBe("↓ 3 rows below");
		expect(countText(1000, "line", true)).toBe("↓ 999+ lines below");
	});
});

describe("menuLines", () => {
	test("draws a short list without markers", () => {
		expect(menuLines("Pick", ["a", "b"], { selected: 1, top: 0 }, WINDOW_SIZE)).toEqual(["Pick (arrow keys, then Enter)", "  a", "> b"]);
	});

	test("names Esc in a menu with a Back row", () => {
		expect(menuLines("Pick", ["a", "Back"], { selected: 0, top: 0 }, WINDOW_SIZE, true)[0]).toBe("Pick (arrow keys, then Enter, or Esc to go back)");
	});

	test("shows more below at the top of a long list", () => {
		const lines = menuLines("Pick", LONG, { selected: 0, top: 0 }, WINDOW_SIZE);

		expect(lines).toHaveLength(WINDOW_SIZE + 3);
		expect(lines[1]).toBe("");
		expect(lines[2]).toBe("> item 0");
		expect(lines.at(-1)).toBe(`  ↓ ${25 - WINDOW_SIZE} rows below`);
	});

	test("shows more above at the bottom of a long list", () => {
		const lines = menuLines("Pick", LONG, { selected: 24, top: 25 - WINDOW_SIZE }, WINDOW_SIZE);

		expect(lines[1]).toBe(`  ↑ ${25 - WINDOW_SIZE} rows above`);
		expect(lines.at(-2)).toBe("> item 24");
		expect(lines.at(-1)).toBe("");
	});
});

describe("askMenu", () => {
	test("returns the row chosen with the arrow keys and Enter", async () => {
		const terminal = fakeTerminal();
		const answer = askMenu("Pick", ["a", "b", "c"], 0, terminal);

		terminal.press({ name: "down" });
		terminal.press({ name: "down" });
		terminal.press({ name: "up" });
		terminal.press({ name: "return" });

		expect(await answer).toBe(1);
		expect(terminal.raw).toEqual([true]);
	});

	test("holds the console's other lines until it closes", async () => {
		const terminal = fakeTerminal();
		const answer = askMenu("Pick", ["a"], 0, terminal);

		expect(terminal.holds).toBe(1);
		terminal.input.emit("end");
		await answer;

		expect(terminal.holds).toBe(0);
	});

	test("starts on the saved choice", async () => {
		const terminal = fakeTerminal();
		const answer = askMenu("Pick", LONG, 20, terminal);

		terminal.press({ name: "return" });

		expect(await answer).toBe(20);
	});

	test("jumps a window, and to either end", async () => {
		const terminal = fakeTerminal();
		const answer = askMenu("Pick", LONG, 0, terminal);

		terminal.press({ name: "end" });
		terminal.press({ name: "pageup" });
		terminal.press({ name: "home" });
		terminal.press({ name: "pagedown" });
		terminal.press({ name: "return" });

		expect(await answer).toBe(WINDOW_SIZE);
	});

	test("shows every row with no more markers in the line console when the rows fit its drawing", async () => {
		const terminal = fakeTerminal();
		const labels = LONG.slice(0, MENU_ROWS - 1);
		const answer = askMenu("Pick", labels, 0, terminal);

		terminal.press({ name: "return" });
		await answer;

		expect(terminal.output).toContain(`  ${labels.at(-1)}\n`);
		expect(terminal.output).not.toContain("more");
	});

	test("returns nothing on Ctrl+C", async () => {
		const terminal = fakeTerminal();
		const answer = askMenu("Pick", ["a"], 0, terminal);

		terminal.press({ name: "c", ctrl: true });

		expect(await answer).toBeUndefined();
		expect(terminal.raw).toEqual([true]);
	});

	test("chooses the back row on Esc", async () => {
		const terminal = fakeTerminal();
		const answer = askMenu("Pick", ["a", "b", "Back"], 0, terminal, 2);

		terminal.press({ name: "escape" });

		expect(await answer).toBe(2);
	});

	test("ignores Esc in a menu without a back row", async () => {
		const terminal = fakeTerminal();
		const answer = askMenu("Pick", ["a", "b"], 0, terminal);

		terminal.press({ name: "escape" });
		terminal.press({ name: "down" });
		terminal.press({ name: "return" });

		expect(await answer).toBe(1);
		expect(terminal.output).not.toContain("Esc");
	});

	test("returns nothing when the input closes", async () => {
		const terminal = fakeTerminal();
		const answer = askMenu("Pick", ["a"], 0, terminal);

		terminal.input.emit("end");

		expect(await answer).toBeUndefined();
		expect(terminal.raw).toEqual([true]);
	});

	test("ignores other keys and keypresses with no key", async () => {
		const terminal = fakeTerminal();
		const answer = askMenu("Pick", ["a", "b"], 0, terminal);

		terminal.press({ name: "x" });
		terminal.press({ name: "c" });
		terminal.input.emit("keypress", "?", undefined);
		terminal.press({ name: "return" });

		expect(await answer).toBe(0);
	});

	test("draws over the last drawing on each move", async () => {
		const terminal = fakeTerminal();
		const answer = askMenu("Pick", ["a", "b"], 0, terminal);

		terminal.press({ name: "down" });
		terminal.press({ name: "return" });
		await answer;

		expect(terminal.output).toBe("\x1b[0JPick (arrow keys, then Enter)\n> a\n  b\n\x1b[3A\x1b[0JPick (arrow keys, then Enter)\n  a\n> b\n");
	});

	test("moves up past the rows that a wide line wraps onto", async () => {
		// The heading is 29 characters and the first row 27, so each fills 2
		// rows of 20, and the second row fills 1.
		const terminal = fakeTerminal(20);
		const answer = askMenu("Pick", ["a, $8 in, $40 out per mil", "b"], 0, terminal);

		terminal.press({ name: "down" });
		terminal.press({ name: "return" });
		await answer;

		expect(terminal.output).toContain("\x1b[5A");
	});
});

describe("terminalAsk", () => {
	test("asks a menu in the terminal, with its back row", async () => {
		const terminal = fakeTerminal();
		const answer = terminalAsk(terminal)("Pick", ["a", "Back"], 0, 1);

		terminal.press({ name: "escape" });

		expect(await answer).toBe(1);
		expect(terminal.output).toContain("Pick (arrow keys, then Enter, or Esc to go back)");
	});
});

describe("screenRows", () => {
	test("counts one row for each line that fits, and more for a line that wraps", () => {
		expect(screenRows(["abc", "", "abcd"], 4)).toBe(3);
		expect(screenRows(["abcde", "abcdefghi"], 4)).toBe(5);
	});

	test("counts columns, not the bytes or code units that hold them", () => {
		expect(screenRows(["  ↓ more"], 8)).toBe(1);
		expect(screenRows(["𝔸𝔹𝔺𝔻"], 4)).toBe(1);
		expect(screenRows(["\u6587\u660e\u6587"], 4)).toBe(2);
	});

	test("counts one row for each line when the width is unknown", () => {
		expect(screenRows(["a".repeat(500), "b"], undefined)).toBe(2);
		expect(screenRows(["a".repeat(500)], 0)).toBe(1);
	});
});

describe("lineDrawing", () => {
	test("holds the console's other lines from its start until it closes", () => {
		const release = vi.fn();
		const hold = vi.fn(() => release);
		const drawing = lineDrawing({ write: vi.fn(), columns: () => undefined, hold });

		expect(hold).toHaveBeenCalledOnce();
		expect(release).not.toHaveBeenCalled();
		drawing.close();
		expect(release).toHaveBeenCalledOnce();
	});

	test("draws the first lines below the console's lines, and the next over them", () => {
		let output = "";
		const drawing = lineDrawing({ write: (text) => { output += text; }, columns: () => 4, hold: () => vi.fn() });

		drawing.draw(() => ["abcde", "f"]);
		drawing.draw(() => ["g"]);

		expect(output).toBe("\x1b[0Jabcde\nf\n\x1b[3A\x1b[0Jg\n");
	});

	test("renders the question in the rows it gives a menu", () => {
		let output = "";
		const drawing = lineDrawing({ write: (text) => { output += text; }, columns: () => undefined, hold: () => vi.fn() });

		drawing.draw((rows) => [`${rows} rows`]);

		expect(output).toBe(`\x1b[0J${MENU_ROWS} rows\n`);
	});
});

describe("processLineDrawing", () => {
	test("draws on the process's output at its width, and holds through the console output", () => {
		const write = vi.spyOn(process.stdout, "write").mockReturnValue(true);
		const release = vi.fn();
		const drawing = processLineDrawing({ hold: () => release })();

		drawing.draw(() => ["menu"]);
		drawing.close();

		expect(write).toHaveBeenCalledWith("\x1b[0Jmenu\n");
		expect(release).toHaveBeenCalledOnce();
		write.mockRestore();
	});
});

describe("processTerminal", () => {
	test("reads the process's input, with the drawings and the interrupt it is given", () => {
		const drawing = vi.fn();
		const interrupt = vi.fn();
		const terminal = processTerminal(drawing, interrupt);

		expect(terminal).toEqual({ input: process.stdin, drawing, interrupt });
	});
});

describe("raw mode", () => {
	test("turns on once across menus, and stays on between them", async () => {
		const terminal = fakeTerminal();
		const first = askMenu("Pick", ["a"], 0, terminal);

		terminal.press({ name: "return" });
		await first;

		const second = askMenu("Pick", ["a"], 0, terminal);

		terminal.press({ name: "return" });
		await second;

		expect(terminal.raw).toEqual([true]);
		expect(terminal.input.isPaused()).toBe(false);
	});

	test("a Ctrl+C while no menu reads interrupts, and one that a menu reads cancels the menu", async () => {
		const terminal = fakeTerminal();
		const answer = askMenu("Pick", ["a"], 0, terminal);

		terminal.press({ name: "c", ctrl: true });
		await answer;

		expect(terminal.interrupts).toBe(0);

		terminal.press({ name: "c", ctrl: true });
		terminal.press({ name: "x" });

		expect(terminal.interrupts).toBe(1);
	});

	test("closeKeys turns raw mode off and stops reading, once, and a closed terminal no longer interrupts", async () => {
		const terminal = fakeTerminal();

		closeKeys(terminal);
		expect(terminal.raw).toEqual([]);

		const answer = askMenu("Pick", ["a"], 0, terminal);

		terminal.press({ name: "return" });
		await answer;
		closeKeys(terminal);
		closeKeys(terminal);
		terminal.press({ name: "c", ctrl: true });

		expect(terminal.raw).toEqual([true, false]);
		expect(terminal.input.isPaused()).toBe(true);
		expect(terminal.interrupts).toBe(0);
	});
});

describe("textLines", () => {
	test("draws the question, then the typed text", () => {
		expect(textLines("Cost per run", "5")).toEqual(["Cost per run (Enter to set, or Esc to go back)", "> 5"]);
	});

	test("draws a warning above the question", () => {
		expect(textLines("Cost per run", "", { warning: "Too big" })).toEqual(["Too big", "Cost per run (Enter to set, or Esc to go back)", "> "]);
	});

	test("draws a star for each character of a masked answer", () => {
		expect(textLines("API key", "sk-é1", { masked: true })).toEqual(["API key (Enter to set, or Esc to go back)", "> *****"]);
	});
});

describe("typedText", () => {
	test("adds a printable character", () => {
		expect(typedText("1", { name: "2", sequence: "2" })).toBe("12");
		expect(typedText("1", { sequence: "," })).toBe("1,");
		expect(typedText("", { name: "space", sequence: " " })).toBe(" ");
	});

	test("removes the last character on Backspace, and nothing from no text", () => {
		expect(typedText("$5", { name: "backspace", sequence: "\b" })).toBe("$");
		expect(typedText("", { name: "backspace" })).toBe("");
	});

	test("types nothing for Ctrl, Esc, control characters, or a key with no text", () => {
		expect(typedText("1", { name: "a", ctrl: true, sequence: "\x01" })).toBeUndefined();
		expect(typedText("1", { name: "u", ctrl: true, sequence: "u" })).toBeUndefined();
		expect(typedText("1", { name: "escape", meta: true, sequence: "\x1b" })).toBeUndefined();
		expect(typedText("1", { name: "up", sequence: "\x1b[A" })).toBeUndefined();
		expect(typedText("1", { name: "tab", sequence: "\t" })).toBeUndefined();
		expect(typedText("1", undefined)).toBeUndefined();
	});
});

describe("askText", () => {
	test("returns the typed text on Enter, and draws it as it is typed", async () => {
		const terminal = fakeTerminal();
		const answer = askText("Turns", terminal);

		terminal.press({ name: "1", sequence: "1" });
		terminal.press({ name: "2", sequence: "2" });
		terminal.press({ name: "backspace" });
		terminal.press({ name: "up", sequence: "\x1b[A" });
		terminal.press({ name: "return", sequence: "\r" });

		expect(await answer).toEqual({ text: "1" });
		expect(terminal.output).toContain("> 12\n");
		expect(terminal.raw).toEqual([true]);
	});

	test("takes a paste, which comes as one key for each character, and masks it", async () => {
		const terminal = fakeTerminal();
		const answer = askText("API key", terminal, { masked: true });

		[..."sk-ab"].forEach((character) => terminal.press({ name: character, sequence: character }));
		terminal.press({ name: "return", sequence: "\r" });

		expect(await answer).toEqual({ text: "sk-ab" });
		expect(terminal.output).toContain("> *****\n");
		expect(terminal.output).not.toContain("sk-ab");
	});

	test("goes back on Esc, and returns nothing on Ctrl+C or a closed input", async () => {
		const back = fakeTerminal();
		const backed = askText("Turns", back);

		back.press({ name: "escape", meta: true });
		expect(await backed).toBe("back");

		const cancel = fakeTerminal();
		const cancelled = askText("Turns", cancel);

		cancel.press({ name: "c", ctrl: true });
		expect(await cancelled).toBeUndefined();

		const closed = fakeTerminal();
		const ended = askText("Turns", closed);

		closed.input.emit("end");
		expect(await ended).toBeUndefined();
	});

	test("holds the console's other lines until it closes, and shows its warning", async () => {
		const terminal = fakeTerminal();
		const answer = terminalAskText(terminal)("Turns", { warning: "Too big" });

		expect(terminal.holds).toBe(1);
		terminal.press({ name: "return" });
		await answer;

		expect(terminal.holds).toBe(0);
		expect(terminal.output).toContain("Too big\nTurns");
	});
});
