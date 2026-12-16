// The full-screen console's header: the status summary's parts on one row,
// and a row for each link that is down.
// docs/design/core/bridge-window/console/full-screen/layout.md#header

import { cutLine, wrapLine } from "../../console-width.js";
import { SESSION_AMOUNTS, SESSION_UNITS } from "../amounts.js";
import { type LimitPart, type StatusSummary, linkText } from "../status-summary.js";
import type { ScreenRow } from "./pane-view.js";

// The most rows the header takes: the row, and one for each link, the game
// and the model.
export const HEADER_ROWS = 3;

const PART_GAP = "   ";

// How soon a part drops from a row too narrow for it: the lowest first, and
// the rightmost first among equals. The phase and a reached limit stay, since
// they say what the run does and why it stopped.
const DROPS = { title: 0, limit: 1, turn: 2, model: 3, never: Infinity };

interface Part {
	text: string;
	drops: number;
}

// The count over the limit, or the count alone when no limit is set.
function limitPart({ name, played, limit, reached }: LimitPart): Part {
	const format = SESSION_AMOUNTS[name];
	const amount = limit === undefined ? format(played) : `${format(played)}/${format(limit)}`;

	return reached ? { text: `${amount}${SESSION_UNITS[name]} reached`, drops: DROPS.never } : { text: `${amount}${SESSION_UNITS[name]}`, drops: DROPS.limit };
}

// With MCP, the client plays the turns with no model, phase, or limits of the
// bridge's, so only the turn shows.
function rowParts({ connection, agents, phase, turn, limits }: StatusSummary): Part[] {
	const title = { text: "Sentient Systems", drops: DROPS.title };
	const turnParts = turn === undefined ? [] : [{ text: `turn ${turn}`, drops: DROPS.turn }];

	if (connection === "mcp") {
		return [title, ...turnParts];
	}

	return [title, { text: agents, drops: DROPS.model }, { text: phase, drops: DROPS.never }, ...turnParts, ...limits.map(limitPart)];
}

// The index of the part that drops next, or -1 when none can.
function nextDrop(parts: Part[]): number {
	const next = parts.reduce((found, { drops }, index) => drops <= (parts[found]?.drops ?? Infinity) ? index : found, -1);

	return parts[next]?.drops === DROPS.never ? -1 : next;
}

// The parts on one row, with parts dropped until it fits, and cut at the
// edge when the parts that stay are still too wide.
function fitRow(parts: Part[], columns: number): string {
	const row = parts.map(({ text }) => text).join(PART_GAP);
	const next = nextDrop(parts);

	if (next === -1 || wrapLine(row, columns).length === 1) {
		return cutLine(row, columns);
	}

	return fitRow(parts.filter((_, index) => index !== next), columns);
}

export function headerRows(summary: StatusSummary, columns: number): ScreenRow[] {
	const links = summary.links.map((part): ScreenRow => ({ text: cutLine(linkText(part), columns), level: "warn" }));

	return [{ text: fitRow(rowParts(summary), columns), level: "log" }, ...links];
}
