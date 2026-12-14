// The sidebar's Setup frame: the setup that the next start plays, and the
// button that sets it up or edits it.
// docs/design/core/bridge-window/page/frames.md has the design.

import type { Action } from "../../../bridge/src/control/actions.js";
import type { RunStatus } from "../../../bridge/src/control/runs.js";
import { type SetupPart, summarize } from "../../../bridge/src/control/status-summary.js";
import { actionButton } from "./action-button.js";
import type { SidebarFrame } from "./sidebar.js";

// Why the button is off while the setup action acts, until the window has its
// setup form.
const NO_FORM = "The window can't change the setup yet. Set model in the config file.";

// The model's rows, each with its label, or the sentence that stands for them.
function setupLines(setup: SetupPart): { label: string; value: string }[] | string {
	if (setup.kind === "none") {
		return "Not set up yet";
	}

	if (setup.kind === "end-turn-only") {
		return "Agents end each turn with no model, because of --end-turn-only";
	}

	return [
		{ label: "Model", value: setup.id },
		{ label: "Provider", value: setup.provider },
		{ label: "Run mode", value: setup.runMode },
		{ label: "Effort", value: setup.effort },
	];
}

function setupElement(document: Document, setup: SetupPart): HTMLElement {
	const lines = setupLines(setup);

	if (typeof lines === "string") {
		const note = document.createElement("p");

		note.className = "frame-note";
		note.textContent = lines;

		return note;
	}

	const list = document.createElement("dl");

	for (const { label, value } of lines) {
		const term = document.createElement("dt");
		const detail = document.createElement("dd");

		term.textContent = label;
		detail.textContent = value;
		list.append(term, detail);
	}

	return list;
}

// The button follows the setup action, so it is off with the action's
// reason, such as while a run plays.
const buttonAction = (setup: Action): Action => setup.acts ? { acts: false, reason: NO_FORM } : setup;

// Shows "Not set up yet" until the first status, with the button off.
export function setupFrame(document: Document): SidebarFrame {
	const shown = document.createElement("div");
	const { button, setAction } = actionButton(document, "Set up");

	shown.className = "setup";
	shown.append(setupElement(document, { kind: "none" }));

	return {
		title: "Setup",
		body: [shown, button],
		setStatus: (status: RunStatus) => {
			const { setup } = summarize(status);

			shown.replaceChildren(setupElement(document, setup));
			button.textContent = setup.kind === "none" ? "Set up" : "Edit";
			setAction(buttonAction(status.actions.setup));
		},
	};
}
