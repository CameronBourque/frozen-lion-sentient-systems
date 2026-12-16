// The full-screen console's rows, laid out from the screen and the terminal's
// size, with no terminal.
// docs/design/core/bridge-window/console/full-screen/layout.md has the design.

import { wrapLine } from "../../console-width.js";
import { MENU_ROWS, type Render } from "../../model/menu.js";
import { KEY_GAP, type StatusScreen } from "./console.js";
import { HEADER_ROWS, headerRows } from "./header.js";
import type { PaneLine } from "./pane.js";
import { type PaneView, type ScreenRow, blankRows, lineRows, paneLabels, viewRows } from "./pane-view.js";

// The pane shows the log lines from its view, or a question in their place,
// rendered at the pane's height.
export type PaneBody = { kind: "log"; lines: readonly PaneLine[]; view: PaneView } | { kind: "drawing"; render: Render };

export interface Screen extends StatusScreen {
	body: PaneBody;
}

export interface ScreenSize {
	columns: number;
	rows: number;
}

const plainRows = (lines: readonly string[], columns: number): ScreenRow[] => lines.flatMap((text) => lineRows({ text, level: "log" }, columns));

// The keys packed into rows, broken between keys, so no label splits unless it
// is wider than a row on its own.
function footerRows(keys: readonly string[], columns: number): ScreenRow[] {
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

// A question renders at the pane's height, so a menu's window fills the pane.
// It starts at the pane's top, with blank rows below, and is cut at the
// bottom when its lines wrap onto more rows.
function drawingRows(render: Render, columns: number, height: number): ScreenRow[] {
	const shown = plainRows(render(height), columns).slice(0, height);

	return [...shown, ...blankRows(height - shown.length)];
}

// The rows the terminal needs at its width: the header with every link down,
// so a link that goes down never hides the pane, the footer, which a narrow
// terminal wraps onto more rows, and MENU_ROWS between them, the rows the line
// console gives a menu.
export function rowsNeeded({ keys }: Pick<StatusScreen, "keys">, columns: number): number {
	return HEADER_ROWS + footerRows(keys, columns).length + MENU_ROWS;
}

// In place of a layout that a menu wouldn't fit, a line that says how many
// rows the terminal needs at its width, from the top, as far as it fits.
function tooSmallRows(needed: number, { columns, rows }: ScreenSize): ScreenRow[] {
	const text = `The terminal is too small for the console. Make it at least ${needed} rows tall, or wider.`;
	const shown = lineRows({ text, level: "warn" }, columns).slice(0, rows);

	return [...shown, ...blankRows(rows - shown.length)];
}

// The header's rows, the footer's rows, and the pane's height between them.
interface Frame {
	top: ScreenRow[];
	bottom: ScreenRow[];
	height: number;
}

// The footer adds the labels of the pane's keys that act after the status's
// keys. A label that wraps onto a row of its own takes that row from the pane,
// which can only make more keys act, such as Home once the oldest row is out
// of sight, so the labels are read again at the smaller pane, where each key
// that acted still acts. Labels that would leave the pane no rows show none.
// A menu's footer has no keys, so the size check leaves the labels out.
function frame({ summary, keys, body }: Screen, { columns, rows }: ScreenSize): Frame {
	const top = headerRows(summary, columns);

	const framed = (labels: string[]): Frame => {
		const bottom = footerRows([...keys, ...labels], columns);

		return { top, bottom, height: rows - top.length - bottom.length };
	};

	const plain = framed([]);

	if (body.kind === "drawing") {
		return plain;
	}

	const first = framed(paneLabels(body.lines, body.view, columns, plain.height));
	const labelled = framed(paneLabels(body.lines, body.view, columns, first.height));

	return labelled.height > 0 ? labelled : plain;
}

// The rows the pane shows the screen's body in, or none while the terminal is
// too small, so a scroll key moves nothing while the pane is hidden.
export const paneHeight = (screen: Screen, size: ScreenSize): number => size.rows < rowsNeeded(screen, size.columns) ? 0 : frame(screen, size).height;

// Exactly one row for each of the terminal's rows, so a draw covers the whole
// screen: the header at the top, the footer at the bottom, and the pane in
// between. The pane must fit a menu's window between its heading and its more
// markers, and a smaller terminal gets the line that asks for more rows
// instead.
export function layoutScreen(screen: Screen, size: ScreenSize): ScreenRow[] {
	const { body } = screen;
	const { columns, rows } = size;
	const needed = rowsNeeded(screen, columns);

	if (rows < needed) {
		return tooSmallRows(needed, size);
	}

	const { top, bottom, height } = frame(screen, size);
	const pane = body.kind === "log" ? viewRows(body.lines, body.view, columns, height) : drawingRows(body.render, columns, height);

	return [...top, ...pane, ...bottom];
}
