// Layout: docs/design/core/bridge-window/console/full-screen/layout.md

import { wrapLine } from "../../console-width.js";
import { MENU_ROWS, type Render } from "../../model/menu.js";
import { KEY_GAP, type StatusScreen } from "./console.js";
import { HEADER_ROWS, headerRows } from "./header.js";
import { type PaneLine, type PaneView, type ScreenRow, blankRows, lineRows, paneLabels, viewRows } from "./pane-view.js";

// heading sits above the lines, and labels go before the pane's own.
export interface LogBody {
	kind: "log";
	heading: readonly string[];
	labels: readonly string[];
	lines: readonly PaneLine[];
	view: PaneView;
}

export type PaneBody = LogBody | { kind: "drawing"; render: Render };

export interface Screen extends StatusScreen {
	body: PaneBody;
}

export interface ScreenSize {
	columns: number;
	rows: number;
}

const plainRows = (lines: readonly string[], columns: number): ScreenRow[] => lines.flatMap((text) => lineRows({ text, level: "log" }, columns));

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

function drawingRows(render: Render, columns: number, height: number): ScreenRow[] {
	const shown = plainRows(render(height), columns).slice(0, height);

	return [...shown, ...blankRows(height - shown.length)];
}

export function rowsNeeded({ keys }: Pick<StatusScreen, "keys">, columns: number): number {
	return HEADER_ROWS + footerRows(keys, columns).length + MENU_ROWS;
}

function tooSmallRows(needed: number, { columns, rows }: ScreenSize): ScreenRow[] {
	const text = `The terminal is too small for the console. Make it at least ${needed} rows tall, or wider.`;
	const shown = lineRows({ text, level: "warn" }, columns).slice(0, rows);

	return [...shown, ...blankRows(rows - shown.length)];
}

// height is the rows left for the lines, under the heading.
interface Frame {
	top: ScreenRow[];
	heading: ScreenRow[];
	bottom: ScreenRow[];
	height: number;
}

// A menu's footer has no keys, so the size check leaves the labels out.
function frame({ summary, keys, body }: Screen, { columns, rows }: ScreenSize): Frame {
	const top = headerRows(summary, columns, HEADER_ROWS + rows - rowsNeeded({ keys }, columns));

	const framed = (labels: readonly string[]): Frame => {
		const bottom = footerRows([...keys, ...labels], columns);
		const pane = rows - top.length - bottom.length;
		const heading = body.kind === "log" ? plainRows(body.heading, columns).slice(0, Math.max(pane, 0)) : [];

		return { top, heading, bottom, height: pane - heading.length };
	};

	const plain = framed([]);

	if (body.kind === "drawing") {
		return plain;
	}

	const first = framed([...body.labels, ...paneLabels(body.lines, body.view, columns, plain.height)]);
	const labelled = framed([...body.labels, ...paneLabels(body.lines, body.view, columns, first.height)]);

	return labelled.height > 0 ? labelled : plain;
}

// None while too small, so a scroll key moves nothing in a hidden pane.
export const paneHeight = (screen: Screen, size: ScreenSize): number => size.rows < rowsNeeded(screen, size.columns) ? 0 : frame(screen, size).height;

// One row for each terminal row, so a draw covers the whole screen.
export function layoutScreen(screen: Screen, size: ScreenSize): ScreenRow[] {
	const { body } = screen;
	const { columns, rows } = size;
	const needed = rowsNeeded(screen, columns);

	if (rows < needed) {
		return tooSmallRows(needed, size);
	}

	const { top, heading, bottom, height } = frame(screen, size);
	const pane = body.kind === "log" ? viewRows(body.lines, body.view, columns, height) : drawingRows(body.render, columns, height);

	return [...top, ...heading, ...pane, ...bottom];
}
