// Console pane: docs/design/core/bridge-window/console/README.md#screen

import type { ConsoleLevel } from "../../console-output.js";

const PANE_LINES = 1000;

// number counts from the bridge's start, so it names one line as old ones drop.
export interface PaneLine {
	number: number;
	text: string;
	level: ConsoleLevel;
}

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
