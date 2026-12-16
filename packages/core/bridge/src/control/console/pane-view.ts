// The rows of log lines the full-screen console's pane shows, from a view
// that follows the newest line or holds one. The design is in
// docs/design/core/bridge-window/console/full-screen/log-pane.md.

import { wrapLine } from "../../console-width.js";
import type { PaneLine } from "./pane.js";

// A row of the screen, at the level of the line it comes from.
export type ScreenRow = Pick<PaneLine, "text" | "level">;

// A view that is scrolled up holds the number of the line at the pane's
// bottom, and how many of that line's rows lie below the pane.
export type PaneView = { kind: "follow" } | { kind: "held"; line: number; below: number };

export const FOLLOW: PaneView = { kind: "follow" };

const BLANK: ScreenRow = { text: "", level: "log" };

// The fewest rows that leave a row of lines between the count rows.
const COUNTED_HEIGHT = 3;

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

// The rows each page key moves the pane's bottom.
interface Pages {
	up: number;
	down: number;
}

// Where each move puts the pane's bottom, from the bottom it shows now.
const MOVES: Record<ViewMove, (measured: Measured, place: RowPlace, pages: Pages) => RowPlace> = {
	pageUp: (measured, place, { up }) => placeUp(measured, place, up),
	pageDown: (measured, place, { down }) => placeDown(measured, place, down),
	home: () => ({ index: 0, shown: 1 }),
	end: (measured) => newest(measured),
};

// The view after a move. PgUp puts the row above the pane's top row of lines
// at its bottom row of lines, under the count row the view then shows below,
// and PgDn puts the row below the bottom row of lines at the top, so a page
// skips no row. A pane too short for count rows moves by its height. Lines
// that fit leave it following, and a pane with no rows, such as one the line
// that asks for a larger terminal hides, leaves it as it is.
export function moveView(lines: readonly PaneLine[], view: PaneView, move: ViewMove, columns: number, height: number): PaneView {
	if (lines.length === 0) {
		return FOLLOW;
	}

	if (height < 1) {
		return view;
	}

	const measured = measure(lines, columns);
	const bottom = bottomPlace(lines, measured, view, height);
	const { above, below } = paneWindow(lines, measured, bottom, columns, height);
	const pages = height < COUNTED_HEIGHT ? { up: height, down: height } : { up: height - 1 - Number(above > 0), down: height - 1 - Number(below > 0) };
	const moved = MOVES[move](measured, bottom, pages);

	return viewAt(lines, measured, filled(measured, moved, height));
}

// The pane's keys, by the names readline gives them, with the move of each.
export const PANE_KEYS = new Map<string, ViewMove>([
	["pageup", "pageUp"],
	["pagedown", "pageDown"],
	["home", "home"],
	["end", "end"],
]);

// What the pane's keys can move: lines that don't fit, rows above the pane,
// and rows below it.
interface PaneState {
	overflows: boolean;
	above: boolean;
	below: boolean;
}

// Each footer label of the pane's keys, shown only while its keys act, as the
// key table's labels are. PgUp and PgDn share a label, since one never acts
// without the other while the lines don't fit.
const PANE_LABELS: { label: string; acts: (state: PaneState) => boolean }[] = [
	{ label: "[pgup/pgdn] Scroll", acts: ({ overflows }) => overflows },
	{ label: "[home] Oldest", acts: ({ above }) => above },
	{ label: "[end] Newest", acts: ({ below }) => below },
];

// The labels of the pane's keys that act in a pane of the height given.
export function paneLabels(lines: readonly PaneLine[], view: PaneView, columns: number, height: number): string[] {
	if (lines.length === 0 || height < 1) {
		return [];
	}

	const measured = measure(lines, columns);
	const bottom = bottomPlace(lines, measured, view, height);
	const end = newest(measured);
	const state: PaneState = {
		overflows: rowsAbove(measured, end, height + 1) > height,
		above: rowsAbove(measured, bottom, height + 1) > height,
		below: bottom.index !== end.index || bottom.shown !== end.shown,
	};

	return PANE_LABELS.filter(({ acts }) => acts(state)).map(({ label }) => label);
}

// A row in the pane, with the index of its line, and whether it is the
// line's first row and its last.
interface WindowRow {
	row: ScreenRow;
	index: number;
	first: boolean;
	end: boolean;
}

// The rows of the pane, and the lines out of sight above and below once a
// count row takes the pane's top row or its bottom row.
interface PaneWindow {
	rows: WindowRow[];
	above: number;
	below: number;
}

const windowRows = (lines: readonly PaneLine[], index: number, columns: number): WindowRow[] => lineRows(lines[index], columns).map((row, part, rows) => ({ row, index, first: part === 0, end: part === rows.length - 1 }));

// The rows that end at the place, wrapped from there back, so it never wraps
// the lines out of sight. A count row takes an edge row only while there are
// lines to count, which is never while the lines fit, and only while a row of
// lines stays between the count rows. A line cut at an edge counts as shown.
function paneWindow(lines: readonly PaneLine[], { last }: Measured, { index, shown }: RowPlace, columns: number, height: number): PaneWindow {
	const rows = windowRows(lines, index, columns).slice(0, shown);

	for (let at = index - 1; at >= 0 && rows.length < height; at -= 1) {
		rows.unshift(...windowRows(lines, at, columns));
	}

	const kept = rows.slice(Math.max(rows.length - height, 0));

	if (kept.length < COUNTED_HEIGHT) {
		return { rows: kept, above: 0, below: 0 };
	}

	const top = kept[0];
	const bottom = kept[kept.length - 1];
	const above = top.index === 0 && top.first ? 0 : kept[1].index;
	const below = bottom.index === last && bottom.end ? 0 : last - kept[kept.length - 2].index;

	return { rows: kept, above, below };
}

// The most lines a count row names, past which it reads 999+.
const COUNT_CAP = 999;

const countRow = (count: number, arrow: string, side: string): ScreenRow => ({ text: `${arrow} ${count > COUNT_CAP ? `${COUNT_CAP}+` : count} ${count === 1 ? "line" : "lines"} ${side}`, level: "log" });

// The pane's rows for a view, with blank rows above too few, and a count row
// at each edge with lines out of sight past it.
export function viewRows(lines: readonly PaneLine[], view: PaneView, columns: number, height: number): ScreenRow[] {
	if (lines.length === 0) {
		return blankRows(height);
	}

	const measured = measure(lines, columns);
	const { rows, above, below } = paneWindow(lines, measured, bottomPlace(lines, measured, view, height), columns, height);
	const shown = rows.map(({ row }) => row);

	if (above > 0) {
		shown[0] = countRow(above, "↑", "above");
	}

	if (below > 0) {
		shown[shown.length - 1] = countRow(below, "↓", "below");
	}

	return [...blankRows(height - shown.length), ...shown];
}
