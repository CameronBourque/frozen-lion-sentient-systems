// Log pane: docs/design/core/bridge-window/console/full-screen/feed-pane.md

import type { ConsoleLevel } from "../../console-output.js";
import { wrapLine } from "../../console-width.js";
import { countText } from "../../model/menu.js";

// Numbers grow down the list, so one names its line as others come and go.
export interface PaneLine {
	number: number;
	text: string;
	level: ConsoleLevel;
}

export type ScreenRow = Pick<PaneLine, "text" | "level">;

export type PaneView = { kind: "follow" } | { kind: "held"; line: number; below: number };

export const FOLLOW: PaneView = { kind: "follow" };

const BLANK: ScreenRow = { text: "", level: "log" };

// The fewest rows that leave a row of lines between the count rows.
const COUNTED_HEIGHT = 3;

export const blankRows = (count: number): ScreenRow[] => Array<ScreenRow>(count).fill(BLANK);

// Split at breaks first, so a break never counts as a character in a row.
export function lineRows({ text, level }: ScreenRow, columns: number): ScreenRow[] {
	return text.split("\n").flatMap((part) => wrapLine(part, columns)).map((row) => ({ text: row, level }));
}

interface Measured {
	last: number;
	rows: (index: number) => number;
}

// A place after the first shown rows of the line at index.
interface RowPlace {
	index: number;
	shown: number;
}

const measure = (lines: readonly PaneLine[], columns: number): Measured => ({ last: lines.length - 1, rows: (index) => lineRows(lines[index], columns).length });

const newest = ({ last, rows }: Measured): RowPlace => ({ index: last, shown: rows(last) });

function placeUp({ rows }: Measured, place: RowPlace, count: number): RowPlace {
	let { index, shown } = place;

	shown -= count;

	while (shown < 1 && index > 0) {
		index -= 1;
		shown += rows(index);
	}

	return { index, shown: Math.max(shown, 1) };
}

function placeDown({ last, rows }: Measured, place: RowPlace, count: number): RowPlace {
	let { index, shown } = place;

	shown += count;

	while (index < last && shown > rows(index)) {
		shown -= rows(index);
		index += 1;
	}

	return { index, shown: Math.min(shown, rows(index)) };
}

function rowsAbove({ rows }: Measured, place: RowPlace, limit: number): number {
	let count = place.shown;

	for (let index = place.index - 1; index >= 0 && count < limit; index -= 1) {
		count += rows(index);
	}

	return count;
}

function filled(measured: Measured, place: RowPlace, height: number): RowPlace {
	const above = rowsAbove(measured, place, height);

	return above < height ? placeDown(measured, place, height - above) : place;
}

// A line gone holds the next; a resize can leave fewer rows than below.
function heldPlace(lines: readonly PaneLine[], { rows, last }: Measured, line: number, below: number): RowPlace {
	const found = lines.findIndex(({ number }) => number >= line);
	const at = found === -1 ? last : found;

	if (lines[at].number > line) {
		return { index: at, shown: 1 };
	}

	return { index: at, shown: rows(at) - Math.min(below, rows(at) - 1) };
}

function bottomPlace(lines: readonly PaneLine[], measured: Measured, view: PaneView, height: number): RowPlace {
	const place = view.kind === "follow" ? newest(measured) : heldPlace(lines, measured, view.line, view.below);

	return filled(measured, place, height);
}

function viewAt(lines: readonly PaneLine[], { last, rows }: Measured, { index, shown }: RowPlace): PaneView {
	return index === last && shown === rows(last) ? FOLLOW : { kind: "held", line: lines[index].number, below: rows(index) - shown };
}

export type ViewMove = "pageUp" | "pageDown" | "home" | "end";

interface Pages {
	up: number;
	down: number;
}

const MOVES: Record<ViewMove, (measured: Measured, place: RowPlace, pages: Pages) => RowPlace> = {
	pageUp: (measured, place, { up }) => placeUp(measured, place, up),
	pageDown: (measured, place, { down }) => placeDown(measured, place, down),
	home: () => ({ index: 0, shown: 1 }),
	end: (measured) => newest(measured),
};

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

export const PANE_KEYS = new Map<string, ViewMove>([
	["pageup", "pageUp"],
	["pagedown", "pageDown"],
	["home", "home"],
	["end", "end"],
]);

interface PaneState {
	overflows: boolean;
	above: boolean;
	below: boolean;
}

const PANE_LABELS: { label: string; acts: (state: PaneState) => boolean }[] = [
	{ label: "[pgup/pgdn] Scroll", acts: ({ overflows }) => overflows },
	{ label: "[home] Oldest", acts: ({ above }) => above },
	{ label: "[end] Newest", acts: ({ below }) => below },
];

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

// Whether a held view shows the oldest line's first row, where pages load.
export function atOldest(lines: readonly PaneLine[], view: PaneView, columns: number, height: number): boolean {
	if (view.kind === "follow" || lines.length === 0 || height < 1) {
		return false;
	}

	const measured = measure(lines, columns);

	return rowsAbove(measured, bottomPlace(lines, measured, view, height), height + 1) <= height;
}

interface WindowRow {
	row: ScreenRow;
	index: number;
	first: boolean;
	end: boolean;
}

interface PaneWindow {
	rows: WindowRow[];
	above: number;
	below: number;
}

const windowRows = (lines: readonly PaneLine[], index: number, columns: number): WindowRow[] => lineRows(lines[index], columns).map((row, part, rows) => ({ row, index, first: part === 0, end: part === rows.length - 1 }));

// Wraps back from the place, so lines out of sight never wrap.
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

const countRow = (count: number, below: boolean): ScreenRow => ({ text: countText(count, "line", below), level: "log" });

export function viewRows(lines: readonly PaneLine[], view: PaneView, columns: number, height: number): ScreenRow[] {
	if (lines.length === 0) {
		return blankRows(height);
	}

	const measured = measure(lines, columns);
	const { rows, above, below } = paneWindow(lines, measured, bottomPlace(lines, measured, view, height), columns, height);
	const shown = rows.map(({ row }) => row);

	if (above > 0) {
		shown[0] = countRow(above, false);
	}

	if (below > 0) {
		shown[shown.length - 1] = countRow(below, true);
	}

	return [...blankRows(height - shown.length), ...shown];
}
