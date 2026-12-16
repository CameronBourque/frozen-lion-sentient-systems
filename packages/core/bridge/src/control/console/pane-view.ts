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

// The line at the pane's bottom, and its rows below the pane. A line the pane
// dropped holds the oldest line it keeps, whose rows then fill from the top.
function viewBottom(lines: readonly PaneLine[], view: PaneView): { index: number; below: number } {
	if (view.kind === "follow") {
		return { index: lines.length - 1, below: 0 };
	}

	const index = view.line - lines[0].number;

	return index < 0 ? { index: 0, below: 0 } : { index: Math.min(index, lines.length - 1), below: view.below };
}

// The rows that end at the view's bottom, wrapped from there back, so it never
// wraps the lines out of sight. A resize can leave a held line fewer rows than
// its rows below, so at least its first row stays in the pane. A view so near
// the oldest line that blank rows would show above fills from the oldest row,
// and too few rows in all leave blank rows above.
export function viewRows(lines: readonly PaneLine[], view: PaneView, columns: number, height: number): ScreenRow[] {
	if (lines.length === 0) {
		return blankRows(height);
	}

	const { index, below } = viewBottom(lines, view);
	const held = lineRows(lines[index], columns);
	const kept = held.length - Math.min(below, held.length - 1);
	const rows = held.slice(0, kept);

	for (let at = index - 1; at >= 0 && rows.length < height; at -= 1) {
		rows.unshift(...lineRows(lines[at], columns));
	}

	if (rows.length >= height) {
		return rows.slice(rows.length - height);
	}

	const after = held.slice(kept);

	for (let at = index + 1; at < lines.length && rows.length + after.length < height; at += 1) {
		after.push(...lineRows(lines[at], columns));
	}

	const shown = [...rows, ...after].slice(0, height);

	return [...blankRows(height - shown.length), ...shown];
}
