// The console drawn on the terminal's whole screen: the header, the pane, and
// the footer, drawn whole again on each change.
// docs/design/core/bridge-window/console/full-screen/README.md has the design.

import fs from "node:fs";
import type { ConsoleLevel } from "../../console-output.js";
import type { Drawing } from "../../model/menu.js";
import type { Control } from "../runs.js";
import { statusScreen } from "./console.js";
import { type Screen, type ScreenSize, layoutScreen, paneHeight, rowsNeeded } from "./layout.js";
import type { ConsolePane } from "./pane.js";
import { FOLLOW, type PaneView, type ScreenRow, type ViewMove, moveView } from "./pane-view.js";

// The alternate screen with the cursor hidden, as a full-screen program such
// as vim uses, and back.
const ENTER = "\x1b[?1049h\x1b[?25l";
const LEAVE = "\x1b[?25h\x1b[?1049l";

// Each level's colour, since every row goes to one output and a warning can't
// go to stderr, which would draw over the screen.
const COLOURS: Record<ConsoleLevel, string> = {
	log: "",
	warn: "\x1b[33m",
	error: "\x1b[31m",
};

// write draws, and writeAtExit writes at once, since an exit handler runs no
// later write and a write to a terminal is asynchronous on Windows. onResize
// calls the listener on each change of size until the returned call stops it.
export interface ScreenOutput {
	write: (text: string) => void;
	writeAtExit: (text: string) => void;
	size: () => ScreenSize;
	onResize: (listener: () => void) => () => void;
}

// The pane's own keys, by the name readline gives them, which the console's
// key reader passes to the pane before its key table.
const PANE_KEYS = new Map<string, ViewMove>([
	["pageup", "pageUp"],
	["pagedown", "pageDown"],
	["home", "home"],
	["end", "end"],
]);

// drawing opens a question's drawing in the pane. showLog gives the pane back
// to the log lines, once the console's keys are read again. paneKey gives
// what a press of the key does in the pane, or undefined for a key the pane
// doesn't take. leave gives the
// terminal its normal screen back, once. close leaves too, then prints the
// last status lines and the lines after, once, since the alternate screen
// took the log lines with it. An uncaught error leaves first, so its message
// prints on the normal screen, and the exit closes after.
export interface FullScreen {
	drawing: () => Drawing;
	showLog: () => void;
	paneKey: (name: string) => (() => void) | undefined;
	leave: () => void;
	close: (after: string[]) => void;
}

// A terminal too small for a menu at the start gets the line console, with
// the rows the full screen needs, so it never opens on the line that asks for
// a larger terminal.
export type FullScreenResult =
	| { ok: true; screen: FullScreen }
	| { ok: false; needed: number };

export function processScreenOutput(): ScreenOutput {
	return {
		write: (text) => process.stdout.write(text),
		writeAtExit: (text) => fs.writeSync(process.stdout.fd, text),
		size: () => ({ columns: process.stdout.columns, rows: process.stdout.rows }),
		onResize: (listener) => {
			process.stdout.on("resize", listener);

			return () => process.stdout.off("resize", listener);
		},
	};
}

const coloured = ({ text, level }: ScreenRow): string => COLOURS[level] === "" ? text : `${COLOURS[level]}${text}\x1b[39m`;

// Each row goes to its own line, cleared first, so a shorter row leaves none
// of the last draw behind, and no row ends in a line break that would scroll
// the screen.
const screenText = (rows: ScreenRow[]): string => rows.map((row, index) => `\x1b[${index + 1};1H\x1b[2K${coloured(row)}`).join("");

// Enters the alternate screen and draws the pane's log lines, the status's
// header, and its keys, again on each new line, status change, and resize. A
// question's drawing takes the pane, and the footer shows no keys, since the
// question reads them. A closed question stays until the next one draws over
// it or showLog, so the log lines don't flash between the questions of a
// menu, even while the next one loads.
export function openFullScreen(pane: Pick<ConsolePane, "lines" | "onLine">, control: Pick<Control, "status" | "onStatus">, output: ScreenOutput): FullScreenResult {
	const size = output.size();
	const needed = rowsNeeded(statusScreen(control.status()), size.columns);

	if (size.rows < needed) {
		return { ok: false, needed };
	}

	const drawings: { lines: string[] }[] = [];
	// The drawing in the pane, or undefined for the log lines.
	let shown: { lines: string[] } | undefined;
	let open = true;
	let closed = false;
	// The log lines' view, which holds while a drawing takes the pane.
	let view: PaneView = FOLLOW;

	const screenNow = (): Screen => {
		const { header, keys } = statusScreen(control.status());

		return shown === undefined ? { header, keys, body: { kind: "log", lines: pane.lines(), view } } : { header, keys: [], body: { kind: "drawing", lines: shown.lines } };
	};

	// A question can still draw once the screen is left, while the bridge
	// exits.
	const draw = (): void => {
		if (!open) {
			return;
		}

		output.write(screenText(layoutScreen(screenNow(), output.size())));
	};

	const stops = [pane.onLine(draw), control.onStatus(draw), output.onResize(draw)];

	output.write(ENTER);
	draw();

	const leave = (): void => {
		if (open) {
			open = false;
			stops.forEach((stop) => stop());
			output.writeAtExit(LEAVE);
		}
	};

	const screen: FullScreen = {
		drawing: () => {
			const drawing = { lines: [] as string[] };

			drawings.push(drawing);

			return {
				draw: (lines) => {
					drawing.lines = lines;
					shown = drawing;
					draw();
				},
				// A drawing under this one shows again, such as a menu whose
				// question closes.
				close: () => {
					drawings.splice(drawings.indexOf(drawing), 1);

					const under = drawings.at(-1);

					if (under !== undefined) {
						shown = under;
						draw();
					}
				},
			};
		},
		// An open drawing keeps the pane.
		showLog: () => {
			shown = drawings.at(-1);
			draw();
		},
		// A page is the rows the pane shows now, at the terminal's size now.
		paneKey: (name) => {
			const move = PANE_KEYS.get(name);

			return move === undefined ? undefined : () => {
				const size = output.size();

				view = moveView(pane.lines(), view, move, size.columns, paneHeight(screenNow(), size));
				draw();
			};
		},
		leave,
		close: (after) => {
			leave();

			if (!closed) {
				closed = true;
				output.writeAtExit(`${[...statusScreen(control.status()).header, ...after].join("\n")}\n`);
			}
		},
	};

	return { ok: true, screen };
}
