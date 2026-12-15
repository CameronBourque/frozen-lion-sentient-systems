// The run buttons for the connection, each on or off by its action in the
// status, and the errors of a call the bridge refused.
// docs/design/core/bridge-window/page/header.md has the design.

import type { ActionName } from "../../../bridge/src/control/actions.js";
import type { ConnectionKind } from "../../../bridge/src/config.js";
import type { RunStatus } from "../../../bridge/src/control/runs.js";
import { actionButton } from "./action-button.js";
import { type BridgeRequest, post } from "./bridge.js";

// The built-in agent's runs start and stop here. An MCP client plays no run
// of the bridge's, so its Stop ends the connection and returns to the Main
// menu.
const RUN_BUTTONS: { connection: ConnectionKind; action: ActionName; label: string; path: string }[] = [
	{ connection: "agent", action: "start", label: "Start", path: "/start" },
	{ connection: "agent", action: "pause", label: "Pause", path: "/pause" },
	{ connection: "agent", action: "resume", label: "Resume", path: "/resume" },
	{ connection: "agent", action: "stop", label: "Stop", path: "/stop" },
	{ connection: "mcp", action: "main-menu", label: "Stop", path: "/main-menu" },
];

// Draws the buttons once, so a status event never takes a button from under
// the pointer or the focus, and returns the call that sets them from a
// status. The built-in agent's buttons show, off, until the first status.
// Only a switch of the connection changes which buttons show, and the Main
// menu keeps the ones shown last, since the run's screen is hidden then. A
// status event clears the refusal, since the call's reason may no longer
// hold.
export function showRunButtons(root: HTMLElement, request: BridgeRequest): (status: RunStatus) => void {
	const document = root.ownerDocument;
	const refusal = document.createElement("p");
	const buttons = RUN_BUTTONS.map(({ connection, action, label, path }) => {
		const { button, setAction } = actionButton(document, label);

		button.addEventListener("click", () => void post(request, path).then((errors) => {
			refusal.textContent = errors.join(" ");
		}));

		button.hidden = connection !== "agent";

		return { connection, action, button, setAction };
	});

	refusal.className = "refusal";
	refusal.setAttribute("role", "status");
	root.replaceChildren(...buttons.map(({ button }) => button), refusal);

	return ({ connection, actions }) => {
		refusal.textContent = "";

		for (const each of buttons) {
			each.setAction(actions[each.action]);

			if (connection !== "none") {
				each.button.hidden = each.connection !== connection;
			}
		}
	};
}
