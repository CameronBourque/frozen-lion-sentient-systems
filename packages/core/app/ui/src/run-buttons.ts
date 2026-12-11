// The run buttons: Start, Pause, Resume, and Stop, each on or off by its action
// in the status, and the errors of a call the bridge refused.
// docs/design/core/bridge-window/status-view.md has the design.

import type { ActionName } from "../../../bridge/src/control/actions.js";
import type { RunStatus } from "../../../bridge/src/control/runs.js";
import { type BridgeRequest, post } from "./bridge.js";

const RUN_BUTTONS: { action: ActionName; label: string; path: string }[] = [
	{ action: "start", label: "Start", path: "/start" },
	{ action: "pause", label: "Pause", path: "/pause" },
	{ action: "resume", label: "Resume", path: "/resume" },
	{ action: "stop", label: "Stop", path: "/stop" },
];

// Draws the buttons once, so a status event never takes a button from under
// the pointer or the focus, and returns the call that sets them from a
// status. The buttons stay off until the first status. A status event clears
// the refusal, since the call's reason may no longer hold.
export function showRunButtons(root: HTMLElement, request: BridgeRequest): (status: RunStatus) => void {
	const document = root.ownerDocument;
	const refusal = document.createElement("p");
	const buttons = RUN_BUTTONS.map(({ action, label, path }) => {
		const button = document.createElement("button");

		button.type = "button";
		button.textContent = label;
		button.disabled = true;
		button.addEventListener("click", () => void post(request, path).then((errors) => {
			refusal.textContent = errors.join(" ");
		}));

		return { action, button };
	});

	refusal.className = "refusal";
	refusal.setAttribute("role", "status");
	root.replaceChildren(...buttons.map(({ button }) => button), refusal);

	return ({ actions }) => {
		refusal.textContent = "";

		for (const { action, button } of buttons) {
			const now = actions[action];

			button.disabled = !now.acts;
			button.title = now.acts ? "" : now.reason;
		}
	};
}
