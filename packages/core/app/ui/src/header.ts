// Header: docs/design/core/bridge-window/page/header.md

import { SESSION_AMOUNTS } from "../../../bridge/src/control/views/amounts.js";
import type { SessionLimit } from "../../../bridge/src/control/limits.js";
import type { SessionStatus } from "../../../bridge/src/control/session-store.js";
import { type LimitPart, type LinkPart, type StatusSummary, linkText, summarize } from "../../../bridge/src/control/views/status-summary.js";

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

function limitField({ name, played, limit, reached }: LimitPart): Field {
	const format = SESSION_AMOUNTS[name];
	const value = limit === undefined ? format(played) : `${format(played)} / ${format(limit)}`;

	return { label: LIMIT_LABELS[name], value, reached };
}

// The turn keeps its place, so the fields after it don't move.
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

// The list is a live region, so replace only changed text.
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

export function showHeader({ fields, links }: HeaderElements, status: SessionStatus): void {
	const summary = summarize(status);

	fields.replaceChildren(...headerFields(summary).map((field) => fieldElement(fields.ownerDocument, field)));
	showLinks(links, summary.links);
}
