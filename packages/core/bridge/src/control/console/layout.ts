// The full-screen console's rows, laid out from the screen and the terminal's
// size, with no terminal.
// docs/design/core/bridge-window/full-screen-console.md#layout has the design.

import { wrapLine } from "../../console-width.js";
import { KEY_GAP, type StatusScreen } from "./console.js";
import type { PaneLine } from "./pane.js";

// The pane shows the log lines, or a question's drawing in their place.
export type PaneBody = { kind: "log"; lines: readonly PaneLine[] } | { kind: "drawing"; lines: string[] };

export interface Screen extends StatusScreen {
	body: PaneBody;
}

export interface ScreenSize {
	columns: number;
	rows: number;
}

const BLANK: PaneLine = { text: "", level: "log" };

// A line split at its line breaks, then wrapped, so a break never counts as a
// character in a row. Each row keeps the line's level.
function lineRows({ text, level }: PaneLine, columns: number): PaneLine[] {
	return text.split("\n").flatMap((part) => wrapLine(part, columns)).map((row) => ({ text: row, level }));
}

const plainRows = (lines: readonly string[], columns: number): PaneLine[] => lines.flatMap((text) => lineRows({ text, level: "log" }, columns));

// The keys packed into rows, broken between keys, so no label splits unless it
// is wider than a row on its own.
function footerRows(keys: readonly string[], columns: number): PaneLine[] {
	const rows: string[] = [];

	for (const key of keys) {
		const last = rows.at(-1);
		const joined = last === undefined ? key : `${last}${KEY_GAP}${key}`;

		if (last !== undefined && wrapLine(joined, columns).length === 1) {
			rows[rows.length - 1] = joined;
		} else {
			rows.push(key);
		}
	}

	return plainRows(rows, columns);
}

// The newest rows that fit, with blank rows above when there are too few. It
// wraps from the newest line back, so it never wraps the lines out of sight.
function logRows(lines: readonly PaneLine[], columns: number, height: number): PaneLine[] {
	const rows: PaneLine[] = [];

	for (let index = lines.length - 1; index >= 0 && rows.length < height; index -= 1) {
		rows.unshift(...lineRows(lines[index], columns));
	}

	const shown = rows.slice(Math.max(rows.length - height, 0));

	return [...Array<PaneLine>(height - shown.length).fill(BLANK), ...shown];
}

// A drawing starts at the pane's top, with blank rows below.
function drawingRows(lines: readonly string[], columns: number, height: number): PaneLine[] {
	const shown = plainRows(lines, columns).slice(0, height);

	return [...shown, ...Array<PaneLine>(height - shown.length).fill(BLANK)];
}

// Exactly one row for each of the terminal's rows, so a draw covers the whole
// screen: the header at the top, the footer at the bottom, and the pane in
// between. When the header and the footer leave no room, the rows keep the
// footer, so the keys always show.
export function layoutScreen({ header, keys, body }: Screen, { columns, rows }: ScreenSize): PaneLine[] {
	const top = plainRows(header, columns);
	const bottom = footerRows(keys, columns);
	const height = Math.max(rows - top.length - bottom.length, 0);
	const pane = body.kind === "log" ? logRows(body.lines, columns, height) : drawingRows(body.lines, columns, height);

	const all = [...top, ...pane, ...bottom];

	return all.slice(Math.max(all.length - rows, 0));
}
