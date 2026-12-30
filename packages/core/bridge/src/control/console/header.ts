// Header: docs/design/core/bridge-window/console/full-screen/layout.md#header

import { cutLine, wrapLine } from "../../console-width.js";
import { SESSION_AMOUNTS, SESSION_UNITS } from "../views/amounts.js";
import { type LimitPart, type LinkPart, type StatusSummary, linkText } from "../views/status-summary.js";
import type { ScreenRow } from "./pane-view.js";

// The fewest the header may need: its row, the game, and the agents' waits.
export const HEADER_ROWS = 3;

const PART_GAP = "   ";

// Lowest drops first, the rightmost among equals.
const DROPS = { title: 0, limit: 1, turn: 2, model: 3, never: Infinity };

interface Part {
	text: string;
	drops: number;
}

function limitPart({ name, played, limit, reached }: LimitPart): Part {
	const format = SESSION_AMOUNTS[name];
	const amount = limit === undefined ? format(played) : `${format(played)}/${format(limit)}`;

	return reached ? { text: `${amount}${SESSION_UNITS[name]} reached`, drops: DROPS.never } : { text: `${amount}${SESSION_UNITS[name]}`, drops: DROPS.limit };
}

function rowParts({ connection, agents, phase, turn, limits }: StatusSummary): Part[] {
	const title = { text: "Sentient Systems", drops: DROPS.title };
	const turnParts = turn === undefined ? [] : [{ text: `turn ${turn}`, drops: DROPS.turn }];

	if (connection === "mcp") {
		return [title, ...turnParts];
	}

	return [title, { text: agents, drops: DROPS.model }, { text: phase, drops: DROPS.never }, ...turnParts, ...limits.map(limitPart)];
}

function nextDrop(parts: Part[]): number {
	const next = parts.reduce((found, { drops }, index) => drops <= (parts[found]?.drops ?? Infinity) ? index : found, -1);

	return parts[next]?.drops === DROPS.never ? -1 : next;
}

function fitRow(parts: Part[], columns: number): string {
	const row = parts.map(({ text }) => text).join(PART_GAP);
	const next = nextDrop(parts);

	if (next === -1 || wrapLine(row, columns).length === 1) {
		return cutLine(row, columns);
	}

	return fitRow(parts.filter((_, index) => index !== next), columns);
}

// The game is the first link, so only agents' waits are ever counted.
function linkTexts(links: LinkPart[], room: number): string[] {
	if (links.length <= room) {
		return links.map(linkText);
	}

	const shown = links.slice(0, room - 1);

	return [...shown.map(linkText), `${links.length - shown.length} more agents wait to call the model again`];
}

// height is the most rows the header may take, at least HEADER_ROWS.
export function headerRows(summary: StatusSummary, columns: number, height: number): ScreenRow[] {
	const links = linkTexts(summary.links, height - 1).map((text): ScreenRow => ({ text: cutLine(text, columns), level: "warn" }));

	return [{ text: fitRow(rowParts(summary), columns), level: "log" }, ...links];
}
