// Terminal menus: docs/design/core/picker/terminal-menus.md

import { on } from "node:events";
import { emitKeypressEvents } from "node:readline";
import type { ConsoleOutput } from "../console-output.js";
import { dropLastGrapheme, wrapLine } from "../console-width.js";

// Small enough for VS Code's terminal panel, so it never scrolls.
export const WINDOW_SIZE = 5;

// The heading, the window, and a more marker above and below it.
export const MENU_ROWS = WINDOW_SIZE + 3;

const FRAME_ROWS = 3;

export interface MenuState {
	selected: number;
	top: number;
}

export function windowSize(count: number, rows: number): number {
	return count < rows ? count : Math.max(rows - FRAME_ROWS, 1);
}

// No further down than a full window, so a grown window shows no blanks.
export function fitMenu({ selected, top }: MenuState, count: number, window: number): MenuState {
	const filled = Math.min(top, Math.max(count - window, 0));

	if (selected < filled) {
		return { selected, top: selected };
	}

	return { selected, top: Math.max(filled, selected - window + 1) };
}

export function startMenu(count: number, selected: number): MenuState {
	return { selected: Math.min(Math.max(selected, 0), count - 1), top: 0 };
}

export function moveMenu(state: MenuState, count: number, step: number, window: number): MenuState {
	return fitMenu({ selected: Math.min(Math.max(state.selected + step, 0), count - 1), top: state.top }, count, window);
}

const COUNT_CAP = 999;

export function countText(count: number, unit: "line" | "row", below: boolean): string {
	const shown = count > COUNT_CAP ? `${COUNT_CAP}+` : `${count}`;

	return `${below ? "↓" : "↑"} ${shown} ${unit}${count === 1 ? "" : "s"} ${below ? "below" : "above"}`;
}

// A blank line in place of a more marker keeps the menu's height.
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

export interface Key {
	name?: string;
	ctrl?: boolean;
	meta?: boolean;
	sequence?: string;
}

// Called at each draw, since a resize changes the rows.
export type Render = (rows: number) => string[];

export interface Drawing {
	draw: (render: Render) => void;
	close: () => void;
}

// Raw mode makes Ctrl+C a key, so interrupt takes one with no reader.
export interface Terminal {
	input: NodeJS.ReadableStream & { setRawMode: (raw: boolean) => unknown };
	drawing: () => Drawing;
	interrupt: () => void;
}

// columns is read at each drawing, since the terminal may resize.
export interface LineOutput extends Pick<ConsoleOutput, "hold"> {
	write: (text: string) => void;
	columns: () => number | undefined;
}

// A line printed while a question asks would break it, so lines wait.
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

export function processLineDrawing({ hold }: Pick<ConsoleOutput, "hold">): () => Drawing {
	const output: LineOutput = {
		write: (text) => process.stdout.write(text),
		columns: () => process.stdout.columns,
		hold,
	};

	return () => lineDrawing(output);
}

export function processTerminal(drawing: () => Drawing, interrupt: () => void): Terminal {
	return { input: process.stdin, drawing, interrupt };
}

const rawTerminals = new WeakMap<Terminal, (input: unknown, key: Key | undefined) => void>();

// Raw mode stays on, since toggling it makes the Windows console echo.
function openKeys(terminal: Terminal): void {
	if (rawTerminals.has(terminal)) {
		return;
	}

	const { input } = terminal;

	// This listener stays as readers come and go, so it alone means none.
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

// Stops reading, so the process can exit by itself.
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

type Step = (window: number) => number;

const STEPS: Record<string, Step> = {
	up: () => -1,
	down: () => 1,
	pageup: (window) => -window,
	pagedown: (window) => window,
	home: () => -Infinity,
	end: () => Infinity,
};

// Raw mode turns Ctrl+C into a key, so the menu handles it.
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

// A line wider than the terminal wraps onto more rows.
export function screenRows(lines: string[], columns: number | undefined): number {
	return lines.reduce((rows, line) => rows + wrapLine(line, columns).length, 0);
}

// One reader at a time, so a menu asked between reads gets every key.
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

export async function whileDrawn<T>(terminal: Terminal, ask: (draw: Drawing["draw"]) => Promise<T>): Promise<T> {
	const drawing = terminal.drawing();

	try {
		return await ask(drawing.draw);
	} finally {
		drawing.close();
	}
}

export async function askMenu(title: string, labels: string[], start: number, terminal: Terminal, back?: number): Promise<number | undefined> {
	return whileDrawn(terminal, (draw) => chooseRow(title, labels, start, terminal, draw, back));
}

// back is the row Esc returns, or labels.length for a menu with no row.
export type Ask = (title: string, labels: string[], start: number, back?: number) => Promise<number | undefined>;

export function terminalAsk(terminal: Terminal): Ask {
	return (title, labels, start, back) => askMenu(title, labels, start, terminal, back);
}

async function chooseRow(title: string, labels: string[], start: number, terminal: Terminal, draw: Drawing["draw"], back: number | undefined): Promise<number | undefined> {
	let state = startMenu(labels.length, start);
	let window = WINDOW_SIZE;

	// Keeps the state, so the next key moves from what shows.
	const render: Render = (rows) => {
		window = windowSize(labels.length, rows);
		state = fitMenu(state, labels.length, window);

		return menuLines(title, labels, state, window, back !== undefined);
	};

	draw(render);

	// Wrapped, since a cancel ends the reading with no row.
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

export type TextAnswer = { text: string } | "back" | undefined;

// masked shows a star for each character, such as for an API key.
export interface TextOptions {
	warning?: string;
	masked?: boolean;
}

export type AskText = (question: string, options?: TextOptions) => Promise<TextAnswer>;

export function textLines(question: string, text: string, { warning, masked = false }: TextOptions = {}): string[] {
	const shown = masked ? "*".repeat([...text].length) : text;

	return [...(warning === undefined ? [] : [warning]), `${question} (Enter to set, or Esc to go back)`, `> ${shown}`];
}

// A key types its sequence only when it is one printable character.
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
	const render: Render = () => textLines(question, text, options);

	draw(render);

	// Wrapped, since a cancel ends the reading with no answer.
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
