// The window's header: the status summary's parts, each with its label, and a
// reached limit marked. docs/design/core/bridge-window/status-view.md has the
// design.

import { SESSION_AMOUNTS } from "../../../bridge/src/control/amounts.js";
import type { SessionLimit } from "../../../bridge/src/control/limits.js";
import type { RunStatus } from "../../../bridge/src/control/runs.js";
import { type LimitPart, type StatusSummary, summarize } from "../../../bridge/src/control/status-summary.js";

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
// after it don't move when it does.
function headerFields({ agents, phase, turn, limits }: StatusSummary): Field[] {
	return [
		{ label: "Model", value: agents },
		{ label: "Phase", value: phase },
		{ label: "Turn", value: turn === undefined ? "none yet" : String(turn) },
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

// Replaces the list's fields, so a part that the status no longer has, such
// as a cost limit removed, leaves the header.
export function showHeader(list: HTMLElement, status: RunStatus): void {
	list.replaceChildren(...headerFields(summarize(status)).map((field) => fieldElement(list.ownerDocument, field)));
}
