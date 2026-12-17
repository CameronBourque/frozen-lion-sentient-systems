// Run buttons: docs/design/core/bridge-window/page/header.md

import type { ActionName } from "../../../bridge/src/control/actions.js";
import type { SessionStatus } from "../../../bridge/src/control/session-store.js";
import { actionButton } from "./action-button.js";
import { type BridgeRequest, post } from "./bridge.js";

const RUN_BUTTONS: { action: ActionName; label: string; path: string }[] = [
	{ action: "start", label: "Start", path: "/start" },
	{ action: "pause", label: "Pause", path: "/pause" },
	{ action: "resume", label: "Resume", path: "/resume" },
	{ action: "stop", label: "Stop", path: "/stop" },
];

// Drawn once, so a status never takes a button from the pointer.
export function showRunButtons(root: HTMLElement, request: BridgeRequest): (status: SessionStatus) => void {
	const document = root.ownerDocument;
	const refusal = document.createElement("p");
	const buttons = RUN_BUTTONS.map(({ action, label, path }) => {
		const { button, setAction } = actionButton(document, label);

		button.addEventListener("click", () => void post(request, path).then((errors) => {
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
