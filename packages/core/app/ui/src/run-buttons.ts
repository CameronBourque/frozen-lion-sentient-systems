// The built-in agent's run buttons, each on or off by its action in the
// status, and the errors of a call the bridge refused.
// docs/design/core/bridge-window/page/header.md has the design.

import type { ActionName } from "../../../bridge/src/control/actions.js";
import type { RunStatus } from "../../../bridge/src/control/runs.js";
import { actionButton } from "./action-button.js";
import { type BridgeRequest, post } from "./bridge.js";

const RUN_BUTTONS: { action: ActionName; label: string; path: string }[] = [
	{ action: "start", label: "Start", path: "/start" },
	{ action: "pause", label: "Pause", path: "/pause" },
	{ action: "resume", label: "Resume", path: "/resume" },
	{ action: "stop", label: "Stop", path: "/stop" },
];

// Draws the buttons once, so a status event never takes a button from under
// the pointer or the focus, and returns the call that sets them from a
// status. They show, off, until the first status. An MCP client plays no run
// of the bridge's, so they hide with MCP, and the Main menu keeps them as
// they were, since the run's screen is hidden then. A status event clears the
// refusal, since the call's reason may no longer hold.
export function showRunButtons(root: HTMLElement, request: BridgeRequest): (status: RunStatus) => void {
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
