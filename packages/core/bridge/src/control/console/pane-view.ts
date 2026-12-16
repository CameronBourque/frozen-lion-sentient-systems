// The rows of log lines the full-screen console's pane shows, from a view
// that follows the newest line or holds one. The design is in
// docs/design/core/bridge-window/console/full-screen.md#log-pane.

import { wrapLine } from "../../console-width.js";
import type { PaneLine } from "./pane.js";

// A row of the screen, at the level of the line it comes from.
export type ScreenRow = Pick<PaneLine, "text" | "level">;

// A view that is scrolled up holds the number of the line at the pane's
// bottom, and how many of that line's rows lie below the pane.
export type PaneView = { kind: "follow" } | { kind: "held"; line: number; below: number };

export const FOLLOW: PaneView = { kind: "follow" };

const BLANK: ScreenRow = { text: "", level: "log" };

export const blankRows = (count: number): ScreenRow[] => Array<ScreenRow>(count).fill(BLANK);

// A line split at its line breaks, then wrapped, so a break never counts as a
// character in a row. Each row keeps the line's level.
export function lineRows({ text, level }: ScreenRow, columns: number): ScreenRow[] {
	return text.split("\n").flatMap((part) => wrapLine(part, columns)).map((row) => ({ text: row, level }));
}

// The lines measured at a width: the last line's index, and each line's rows.
interface Measured {
	last: number;
	rows: (index: number) => number;
}

// A place between two rows: after the first shown rows of the line at index.
interface RowPlace {
	index: number;
	shown: number;
}

const measure = (lines: readonly PaneLine[], columns: number): Measured => ({ last: lines.length - 1, rows: (index) => lineRows(lines[index], columns).length });

const newest = ({ last, rows }: Measured): RowPlace => ({ index: last, shown: rows(last) });

// The place count rows up, or the oldest line's first row past it.
function placeUp({ rows }: Measured, place: RowPlace, count: number): RowPlace {
	let { index, shown } = place;

	shown -= count;

	while (shown < 1 && index > 0) {
		index -= 1;
		shown += rows(index);
	}

	return { index, shown: Math.max(shown, 1) };
}

// The place count rows down, or the newest row past it.
function placeDown({ last, rows }: Measured, place: RowPlace, count: number): RowPlace {
	let { index, shown } = place;

	shown += count;

	while (index < last && shown > rows(index)) {
		shown -= rows(index);
		index += 1;
	}

	return { index, shown: Math.min(shown, rows(index)) };
}

// The rows above the place, counted up to limit, past which nothing needs
// the count.
function rowsAbove({ rows }: Measured, place: RowPlace, limit: number): number {
	let count = place.shown;

	for (let index = place.index - 1; index >= 0 && count < limit; index -= 1) {
		count += rows(index);
	}

	return count;
}

// A place with too few rows above to fill the pane moves down until they
// fill it, so the pane never shows blank rows above lines below it.
function filled(measured: Measured, place: RowPlace, height: number): RowPlace {
	const above = rowsAbove(measured, place, height);

	return above < height ? placeDown(measured, place, height - above) : place;
}

// The place a held view names. A line the pane dropped holds the oldest line,
// and a resize can leave the line fewer rows than its rows below, so at least
// its first row stays above the place.
function heldPlace(lines: readonly PaneLine[], { rows, last }: Measured, line: number, below: number): RowPlace {
	const index = line - lines[0].number;

	if (index < 0) {
		return { index: 0, shown: 1 };
	}

	const at = Math.min(index, last);

	return { index: at, shown: rows(at) - Math.min(below, rows(at) - 1) };
}

// The place at the pane's bottom for a view, with the pane filled.
function bottomPlace(lines: readonly PaneLine[], measured: Measured, view: PaneView, height: number): RowPlace {
	const place = view.kind === "follow" ? newest(measured) : heldPlace(lines, measured, view.line, view.below);

	return filled(measured, place, height);
}

// A place at the newest row follows it, so a held view always has rows below.
function viewAt(lines: readonly PaneLine[], { last, rows }: Measured, { index, shown }: RowPlace): PaneView {
	return index === last && shown === rows(last) ? FOLLOW : { kind: "held", line: lines[index].number, below: rows(index) - shown };
}

export type ViewMove = "pageUp" | "pageDown" | "home" | "end";

// Where each move puts the pane's bottom, from the bottom it shows now.
const MOVES: Record<ViewMove, (measured: Measured, place: RowPlace, height: number) => RowPlace> = {
	pageUp: (measured, place, height) => placeUp(measured, place, height),
	pageDown: (measured, place, height) => placeDown(measured, place, height),
	home: () => ({ index: 0, shown: 1 }),
	end: (measured) => newest(measured),
};

// The view after a move, by rows of the pane's height. Lines that fit leave
// it following, and a pane with no rows, such as one the line that asks for a
// larger terminal hides, leaves it as it is.
export function moveView(lines: readonly PaneLine[], view: PaneView, move: ViewMove, columns: number, height: number): PaneView {
	if (lines.length === 0) {
		return FOLLOW;
	}

	if (height < 1) {
		return view;
	}

	const measured = measure(lines, columns);
	const moved = MOVES[move](measured, bottomPlace(lines, measured, view, height), height);

	return viewAt(lines, measured, filled(measured, moved, height));
}

// Whether the lines take more rows than the pane's height.
export function overflows(lines: readonly PaneLine[], columns: number, height: number): boolean {
	if (lines.length === 0) {
		return false;
	}

	const measured = measure(lines, columns);

	return rowsAbove(measured, newest(measured), height + 1) > height;
}

// The rows that end at the view's bottom, wrapped from there back, so it never
// wraps the lines out of sight, with blank rows above too few.
export function viewRows(lines: readonly PaneLine[], view: PaneView, columns: number, height: number): ScreenRow[] {
	if (lines.length === 0) {
		return blankRows(height);
	}

	const { index, shown } = bottomPlace(lines, measure(lines, columns), view, height);
	const rows = lineRows(lines[index], columns).slice(0, shown);

	for (let at = index - 1; at >= 0 && rows.length < height; at -= 1) {
		rows.unshift(...lineRows(lines[at], columns));
	}

	const kept = rows.slice(Math.max(rows.length - height, 0));

	return [...blankRows(height - kept.length), ...kept];
}
