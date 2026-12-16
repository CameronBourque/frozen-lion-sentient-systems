// The log lines the console shows, kept for the screen it draws. The status
// for the header and the footer comes from the control layer.
// docs/design/core/bridge-window/console/README.md#screen has the design.

import type { ConsoleLevel } from "../../console-output.js";

// The log file keeps every line, so the pane keeps only the newest ones.
const PANE_LINES = 1000;

// number counts the lines from the bridge's start, so it names the same line
// once older ones drop.
export interface PaneLine {
	number: number;
	text: string;
	level: ConsoleLevel;
}

// add takes a line in the shape the logger prints it, lines gives the lines
// it keeps, oldest first, and onLine calls the listener with each new line
// until the returned call stops it.
export interface ConsolePane {
	add: (text: string, level?: ConsoleLevel) => void;
	lines: () => readonly PaneLine[];
	onLine: (listener: (line: PaneLine) => void) => () => void;
}

export function createPane(cap = PANE_LINES): ConsolePane {
	const kept: PaneLine[] = [];
	const listeners = new Set<(line: PaneLine) => void>();
	let added = 0;

	return {
		add: (text, level = "log") => {
			const line = { number: added, text, level };

			added += 1;

			kept.push(line);

			if (kept.length > cap) {
				kept.shift();
			}

			listeners.forEach((listener) => listener(line));
		},
		lines: () => kept,
		onLine: (listener) => {
			listeners.add(listener);

			return () => listeners.delete(listener);
		},
	};
}
