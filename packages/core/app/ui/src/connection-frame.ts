// The sidebar's Connection frame: who plays the turns, the button that
// switches to the other connection, and the one back to the Main menu.
// docs/design/core/bridge-window/page/frames.md has the design.

import type { RunStatus } from "../../../bridge/src/control/runs.js";
import { CONNECTIONS } from "../../../bridge/src/control/connections.js";
import { actionButton } from "./action-button.js";
import { type BridgeRequest, post } from "./bridge.js";
import type { SidebarFrame } from "./sidebar.js";

// The frame shows only beside the run, once a connection is chosen, so until
// then it names none, with the buttons off. Each button follows its action,
// connect or main-menu, so it is off with the action's reason, such as while
// a run plays. A status event clears the refusal, since the call's reason may
// no longer hold.
export function connectionFrame(document: Document, request: BridgeRequest): SidebarFrame {
	const name = document.createElement("p");
	const about = document.createElement("p");
	const refusal = document.createElement("p");
	const { button, setAction } = actionButton(document, "Switch");
	const mainMenu = actionButton(document, "Main menu");
	const buttons = document.createElement("div");
	let target = CONNECTIONS.agent;

	const show = (errors: string[]): void => {
		refusal.textContent = errors.join(" ");
	};

	name.className = "connection-name";
	name.textContent = "None chosen";
	about.className = "frame-note";
	refusal.className = "refusal";
	refusal.setAttribute("role", "status");
	button.addEventListener("click", () => void post(request, "/connection", { kind: target.kind }).then(show));
	mainMenu.button.addEventListener("click", () => void post(request, "/main-menu").then(show));
	buttons.className = "form-buttons";
	buttons.append(button, mainMenu.button);

	return {
		title: "Connection",
		body: [name, about, buttons, refusal],
		setStatus: ({ connection, actions }: RunStatus) => {
			refusal.textContent = "";

			if (connection === "none") {
				return;
			}

			const chosen = CONNECTIONS[connection];

			target = CONNECTIONS[chosen.other];
			name.textContent = chosen.label;
			about.textContent = chosen.about;
			button.textContent = target.switchTo;
			setAction(actions.connect);
			mainMenu.setAction(actions["main-menu"]);
		},
	};
}
