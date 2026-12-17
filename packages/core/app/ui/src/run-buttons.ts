// Run buttons: docs/design/core/bridge-window/page/header.md

import type { ActionName } from "../../../bridge/src/control/actions.js";
import type { SessionStatus } from "../../../bridge/src/control/session-store.js";
import { actionButton } from "./action-button.js";
import { type BridgeRequest, call, type Refusal } from "./bridge.js";

const RUN_BUTTONS: { action: ActionName; label: string; press: (request: BridgeRequest) => Promise<Refusal> }[] = [
	{ action: "start", label: "Start", press: (request) => call(request, "start", {}) },
	{ action: "pause", label: "Pause", press: (request) => call(request, "pause", {}) },
	{ action: "resume", label: "Resume", press: (request) => call(request, "resume", {}) },
	{ action: "stop", label: "Stop", press: (request) => call(request, "stop", { reason: "The window stopped the run" }) },
];

// Drawn once, so a status never takes a button from the pointer.
export function showRunButtons(root: HTMLElement, request: BridgeRequest): (status: SessionStatus) => void {
	const document = root.ownerDocument;
	const refusal = document.createElement("p");
	const buttons = RUN_BUTTONS.map(({ action, label, press }) => {
		const { button, setAction } = actionButton(document, label);

		button.addEventListener("click", () => void press(request).then(({ errors }) => {
			refusal.textContent = errors.join(" ");
		}));

		return { action, button, setAction };
	});

	refusal.className = "refusal";
	refusal.setAttribute("role", "status");
	root.replaceChildren(...buttons.map(({ button }) => button), refusal);

	return ({ connection, actions }) => {
		refusal.textContent = "";

		if (connection !== "none") {
			root.hidden = connection === "mcp";
		}

		for (const each of buttons) {
			each.setAction(actions[each.action]);
		}
	};
}
