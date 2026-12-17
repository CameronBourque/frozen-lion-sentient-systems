// Reads keys in raw mode, a terminal menu that the arrow keys and Enter
// answer, with a window that scrolls through a long list, and a text question.
// docs/design/core/picker/terminal-menus.md has the design.

import { on } from "node:events";
import { emitKeypressEvents } from "node:readline";
import type { ConsoleOutput } from "../console-output.js";
import { dropLastGrapheme, wrapLine } from "../console-width.js";

// The line console's window, small enough for VS Code's default terminal
// panel, so the terminal itself never scrolls.
export const WINDOW_SIZE = 5;

// The rows the line console gives a menu, and the fewest the full screen's
// pane has: the heading, the window, and a more marker above and below it.
export const MENU_ROWS = WINDOW_SIZE + 3;

// The heading's row and the more markers' rows around the window.
const FRAME_ROWS = 3;

export interface MenuState {
	selected: number;
	// The first row in the window.
	top: number;
}

// The labels a menu shows in the rows it has: every label when they fit
// under the heading, or else a window between the more markers, of at least
// one row.
export function windowSize(count: number, rows: number): number {
	return count < rows ? count : Math.max(rows - FRAME_ROWS, 1);
}

// Moves the window just far enough to show the selected row, and no further
// down than a full window, so a window that grows shows no blank rows.
export function fitMenu({ selected, top }: MenuState, count: number, window: number): MenuState {
	const filled = Math.min(top, Math.max(count - window, 0));

	if (selected < filled) {
		return { selected, top: selected };
	}

	return { selected, top: Math.max(filled, selected - window + 1) };
}

// The window shows the start at the first draw, which fits it to its rows.
export function startMenu(count: number, selected: number): MenuState {
	return { selected: Math.min(Math.max(selected, 0), count - 1), top: 0 };
}

export function moveMenu(state: MenuState, count: number, step: number, window: number): MenuState {
	return fitMenu({ selected: Math.min(Math.max(state.selected + step, 0), count - 1), top: state.top }, count, window);
}

// The most a count row names, past which it reads 999+.
const COUNT_CAP = 999;

// A count of the units out of sight above or below, as the full screen's log
// pane and a menu's more markers show it.
export function countText(count: number, unit: "line" | "row", below: boolean): string {
	const shown = count > COUNT_CAP ? `${COUNT_CAP}+` : `${count}`;

	return `${below ? "↓" : "↑"} ${shown} ${unit}${count === 1 ? "" : "s"} ${below ? "below" : "above"}`;
}

// The menu's lines with the state fitted to a window of the size given. In a
// list that scrolls, a more marker counts the rows out of sight that way, or
// leaves a blank line when there are none, so the menu keeps its height. The
// heading names Esc only in a menu that Esc goes back from.
export function menuLines(title: string, labels: string[], state: MenuState, window: number, back = false): string[] {
	const heading = `${title} (arrow keys, then Enter${back ? ", or Esc to go back" : ""})`;
	const rows = labels.slice(state.top, state.top + window)
		.map((label, row) => `${state.top + row === state.selected ? ">" : " "} ${label}`);

	if (labels.length <= window) {
		return [heading, ...rows];
	}

	const below = labels.length - state.top - window;

	return [
		heading,
		state.top > 0 ? `  ${countText(state.top, "row", false)}` : "",
		...rows,
		below > 0 ? `  ${countText(below, "row", true)}` : "",
	];
}

// sequence is the text the key types, and meta is set for Esc.
export interface Key {
	name?: string;
	ctrl?: boolean;
	meta?: boolean;
	sequence?: string;
}

// A question's lines in the rows the drawing has, such as a menu whose window
// fits them. A drawing calls it at each draw, so the rows can change between
// draws, as the full screen's pane does on a resize.
export type Render = (rows: number) => string[];

// A question on the screen. draw shows it in place of its last drawing, and
// keeps its render for the drawing to call again. close ends the drawing once
// the question is answered.
export interface Drawing {
	draw: (render: Render) => void;
	close: () => void;
}

// The input the menu reads keys from, and the drawing each question opens.
// interrupt takes a Ctrl+C that comes while nothing reads keys, since raw mode
// turns it into a key, not a signal.
// docs/design/core/bridge-window/console/full-screen/layout.md#drawing has the
// design.
export interface Terminal {
	input: NodeJS.ReadableStream & { setRawMode: (raw: boolean) => unknown };
	drawing: () => Drawing;
	interrupt: () => void;
}

// The parts of process.stdout the line console draws with. columns is read at
// each drawing, since the user may resize the terminal, and is undefined when
// the output isn't a terminal.
export interface LineOutput extends Pick<ConsoleOutput, "hold"> {
	write: (text: string) => void;
	columns: () => number | undefined;
}

// The line console draws a question in MENU_ROWS below the console's lines,
// and on each key draws over its last drawing: up to its first row, then clear
// below. A line printed while the question asks would break its next drawing,
// so the console's other lines wait until it closes.
export function lineDrawing({ write, columns, hold }: LineOutput): Drawing {
	const release = hold();
	let drawn = 0;

	return {
		draw: (render) => {
			const lines = render(MENU_ROWS);

			write(`${drawn > 0 ? `\x1b[${drawn}A` : ""}\x1b[0J${lines.join("\n")}\n`);
			drawn = screenRows(lines, columns());
		},
		close: release,
	};
}

// The line console's drawings on the process's output.
export function processLineDrawing({ hold }: Pick<ConsoleOutput, "hold">): () => Drawing {
	const output: LineOutput = {
		write: (text) => process.stdout.write(text),
		columns: () => process.stdout.columns,
		hold,
	};

	return () => lineDrawing(output);
}

// The process's input, with the drawings of the console that draws.
export function processTerminal(drawing: () => Drawing, interrupt: () => void): Terminal {
	return { input: process.stdin, drawing, interrupt };
}

// Each terminal in raw mode, with the listener that takes a Ctrl+C while no
// reader listens.
const rawTerminals = new WeakMap<Terminal, (input: unknown, key: Key | undefined) => void>();

// Turns raw mode on the first time anything reads keys, and keeps it on, with
// the input reading, until closeKeys. Turning it off and on between keys
// leaves the Windows console echoing keys that no reader gets, Ctrl+C too.
// docs/design/core/picker/terminal-menus.md#raw-mode has the design.
function openKeys(terminal: Terminal): void {
	if (rawTerminals.has(terminal)) {
		return;
	}

	const { input } = terminal;

	// The readers come and go, and this listener stays, so it alone means
	// no reader listens.
	const unread = (_input: unknown, key: Key | undefined): void => {
		if (key?.ctrl === true && key.name === "c" && input.listenerCount("keypress") === 1) {
			terminal.interrupt();
		}
	};

	rawTerminals.set(terminal, unread);
	emitKeypressEvents(input);
	input.on("keypress", unread);
	input.setRawMode(true);
	input.resume();
}

// Turns raw mode off and stops reading the input, so the process can exit by
// itself. Does nothing when no key was read.
export function closeKeys(terminal: Terminal): void {
	const unread = rawTerminals.get(terminal);

	if (unread === undefined) {
		return;
	}

	rawTerminals.delete(terminal);
	terminal.input.removeListener("keypress", unread);
	terminal.input.setRawMode(false);
	terminal.input.pause();
}

// The rows a key moves the selected row in a window of the size given.
type Step = (window: number) => number;

// Up and down a row, a window, or to either end.
const STEPS: Record<string, Step> = {
	up: () => -1,
	down: () => 1,
	pageup: (window) => -window,
	pagedown: (window) => window,
	home: () => -Infinity,
	end: () => Infinity,
};

// What a key does: cancel, choose the selected row, go back, move by a step,
// or nothing. Raw mode turns Ctrl+C into a key, so the menu handles it.
export function keyAction(key: Key | undefined): "cancel" | "choose" | "back" | Step | undefined {
	const name = key?.name ?? "";

	if (key?.ctrl === true && name === "c") {
		return "cancel";
	}

	if (name === "return") {
		return "choose";
	}

	if (name === "escape") {
		return "back";
	}

	return Object.hasOwn(STEPS, name) ? STEPS[name] : undefined;
}

// The rows the lines fill on the screen. A line wider than the terminal wraps
// onto more rows, such as a model's name with its price in a narrow panel.
export function screenRows(lines: string[], columns: number | undefined): number {
	return lines.reduce((rows, line) => rows + wrapLine(line, columns).length, 0);
}

// Reads keys in raw mode until onKey returns a result, and returns it, or
// undefined once the input closes. Only one reader runs at a time, so a menu
// asked between reads gets every key. Raw mode stays on after it returns.
export async function readKeys<T>(terminal: Terminal, onKey: (key: Key | undefined) => T | undefined): Promise<T | undefined> {
	// Listens before the first await, so no key is missed.
	const keys = on(terminal.input, "keypress", { close: ["end"] }) as AsyncIterableIterator<[unknown, Key | undefined]>;

	openKeys(terminal);

	for await (const [, key] of keys) {
		const result = onKey(key);

		if (result !== undefined) {
			return result;
		}
	}

	return undefined;
}

// Opens a drawing for the question, and closes it once the question ends,
// after an error too.
export async function whileDrawn<T>(terminal: Terminal, ask: (draw: Drawing["draw"]) => Promise<T>): Promise<T> {
	const drawing = terminal.drawing();

	try {
		return await ask(drawing.draw);
	} finally {
		drawing.close();
	}
}

// Returns the chosen row, or undefined when the user presses Ctrl+C or the
// input closes. Esc returns back, the menu's Back row, or a row past the last
// label for a menu that goes back with no row. It does nothing in a menu
// without back.
export async function askMenu(title: string, labels: string[], start: number, terminal: Terminal, back?: number): Promise<number | undefined> {
	return whileDrawn(terminal, (draw) => chooseRow(title, labels, start, terminal, draw, back));
}

// A menu question: returns the chosen row, or undefined when the user cancels.
// back is the row Esc returns: the menu's Back row, or labels.length for a
// menu that Esc goes back from with no row.
export type Ask = (title: string, labels: string[], start: number, back?: number) => Promise<number | undefined>;

export function terminalAsk(terminal: Terminal): Ask {
	return (title, labels, start, back) => askMenu(title, labels, start, terminal, back);
}

async function chooseRow(title: string, labels: string[], start: number, terminal: Terminal, draw: Drawing["draw"], back: number | undefined): Promise<number | undefined> {
	let state = startMenu(labels.length, start);
	// The window of the last draw, which the page keys move by.
	let window = WINDOW_SIZE;

	// Each draw fits the window to the rows the drawing has now, and keeps
	// the state, so the next key moves from what shows.
	const render: Render = (rows) => {
		window = windowSize(labels.length, rows);
		state = fitMenu(state, labels.length, window);

		return menuLines(title, labels, state, window, back !== undefined);
	};

	draw(render);

	// The row is wrapped, since a cancel ends the reading with no row.
	const chosen = await readKeys(terminal, (key) => {
		const action = keyAction(key);

		if (action === "cancel") {
			return { row: undefined };
		}

		if (action === "choose") {
			return { row: state.selected };
		}

		if (action === "back") {
			return back === undefined ? undefined : { row: back };
		}

		if (action !== undefined) {
			state = moveMenu(state, labels.length, action(window), window);
			draw(render);
		}

		return undefined;
	});

	return chosen?.row;
}

// What a text question returns: the typed text, "back" on Esc, or undefined
// when the user presses Ctrl+C or the input closes.
export type TextAnswer = { text: string } | "back" | undefined;

// How a text question shows: warning above it, such as why the last answer
// was refused, and masked, which shows a star for each character typed, such
// as for an API key.
export interface TextOptions {
	warning?: string;
	masked?: boolean;
}

// A text question.
export type AskText = (question: string, options?: TextOptions) => Promise<TextAnswer>;

export function textLines(question: string, text: string, { warning, masked = false }: TextOptions = {}): string[] {
	const shown = masked ? "*".repeat([...text].length) : text;

	return [...(warning === undefined ? [] : [warning]), `${question} (Enter to set, or Esc to go back)`, `> ${shown}`];
}

// The text after a key, or undefined when the key types nothing. A key types
// its sequence when that is one printable character, so arrow keys and Esc
// type nothing.
export function typedText(text: string, key: Key | undefined): string | undefined {
	if (key?.name === "backspace") {
		return dropLastGrapheme(text);
	}

	const typed = key?.sequence ?? "";
	const printable = [...typed].length === 1 && typed >= " ";

	return printable && key?.ctrl !== true && key?.meta !== true ? text + typed : undefined;
}

export async function askText(question: string, terminal: Terminal, options: TextOptions = {}): Promise<TextAnswer> {
	return whileDrawn(terminal, (draw) => typeText(question, terminal, draw, options));
}

export function terminalAskText(terminal: Terminal): AskText {
	return (question, options) => askText(question, terminal, options);
}

async function typeText(question: string, terminal: Terminal, draw: Drawing["draw"], options: TextOptions): Promise<TextAnswer> {
	let text = "";
	// The question takes the rows it needs, whatever the drawing has.
	const render: Render = () => textLines(question, text, options);

	draw(render);

	// The answer is wrapped, since a cancel ends the reading with no answer.
	const typed = await readKeys(terminal, (key): { answer: TextAnswer } | undefined => {
		const action = keyAction(key);

		if (action === "cancel") {
			return { answer: undefined };
		}

		if (action === "choose") {
			return { answer: { text } };
		}

		if (action === "back") {
			return { answer: "back" };
		}

		const next = typedText(text, key);

		if (next !== undefined) {
			text = next;
			draw(render);
		}

		return undefined;
	});

	return typed?.answer;
}
