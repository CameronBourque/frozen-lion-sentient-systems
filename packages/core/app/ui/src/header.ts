// The window's header: the status summary's parts for the connection, a
// reached limit marked, and a line for each link that is down.
// docs/design/core/bridge-window/page/header.md has the design.

import { SESSION_AMOUNTS } from "../../../bridge/src/control/amounts.js";
import type { SessionLimit } from "../../../bridge/src/control/limits.js";
import type { RunStatus } from "../../../bridge/src/control/runs.js";
import { type LimitPart, type LinkPart, type StatusSummary, summarize } from "../../../bridge/src/control/status-summary.js";

// The header's list of fields, and its list of links that are down.
interface HeaderElements {
	fields: HTMLElement;
	links: HTMLElement;
}

interface Field {
	label: string;
	value: string;
	reached?: boolean;
}

const LIMIT_LABELS: Record<SessionLimit, string> = {
	turnsPerSession: "Turns",
	tokensPerSession: "Tokens",
	costPerSession: "Cost",
};

// The count over the limit, or the count alone when no limit is set.
function limitField({ name, played, limit, reached }: LimitPart): Field {
	const format = SESSION_AMOUNTS[name];
	const value = limit === undefined ? format(played) : `${format(played)} / ${format(limit)}`;

	return { label: LIMIT_LABELS[name], value, reached };
}

// The turn keeps its place before a turn signal names one, so the fields
// after it don't move when it does. With MCP, the client plays the turns with
// no model, phase, or limits of the bridge's, so only the turn shows.
function headerFields({ connection, agents, phase, turn, limits }: StatusSummary): Field[] {
	const turnField = { label: "Turn", value: turn === undefined ? "none yet" : String(turn) };

	if (connection === "mcp") {
		return [turnField];
	}

	return [
		{ label: "Model", value: agents },
		{ label: "Phase", value: phase },
		turnField,
		...limits.map(limitField),
	];
}

// The model's reason is the call's error, which may end in a period.
function linkText(part: LinkPart): string {
	if (part.link === "game") {
		return "Can't reach the game. The bridge connects again once the game is running.";
	}

	const reason = part.reason.replace(/\.$/u, "");
	const time = new Date(part.nextCall).toLocaleTimeString();

	return part.held ? `${reason}. Calling again after Resume, at ${time} at the earliest.` : `${reason}. Calling again at ${time}.`;
}

function fieldElement(document: Document, { label, value, reached = false }: Field): HTMLElement {
	const field = document.createElement("div");
	const term = document.createElement("dt");
	const detail = document.createElement("dd");

	field.className = "field";
	field.classList.toggle("reached", reached);
	term.textContent = label;
	detail.textContent = value;
	field.append(term, detail);

	return field;
}

// Replaces the lines only when their text changes, since the list is a live
// region, and a screen reader reads each new line.
function showLinks(list: HTMLElement, links: LinkPart[]): void {
	const texts = links.map(linkText);

	if (texts.join("\n") === [...list.children].map((line) => line.textContent).join("\n")) {
		return;
	}

	list.replaceChildren(...texts.map((text) => {
		const line = list.ownerDocument.createElement("li");

		line.textContent = text;

		return line;
	}));
}

// Replaces the fields, so a part that the status no longer has, such as a
// cost limit removed, leaves the header.
export function showHeader({ fields, links }: HeaderElements, status: RunStatus): void {
	const summary = summarize(status);

	fields.replaceChildren(...headerFields(summary).map((field) => fieldElement(fields.ownerDocument, field)));
	showLinks(links, summary.links);
}
