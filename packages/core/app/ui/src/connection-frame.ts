// Connection frame: docs/design/core/bridge-window/page/frames.md

import type { SessionStatus } from "../../../bridge/src/control/session-store.js";
import { CONNECTIONS } from "../../../bridge/src/control/views/connections.js";
import { actionButton } from "./action-button.js";
import { type BridgeRequest, call } from "./bridge.js";
import type { SidebarFrame } from "./sidebar.js";

// A status event clears the refusal, since its reason may no longer hold.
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
	button.addEventListener("click", () => void call(request, "connect", { kind: target.kind }).then(({ errors }) => show(errors)));
	mainMenu.button.addEventListener("click", () => void call(request, "main-menu", {}).then(({ errors }) => show(errors)));
	buttons.className = "form-buttons";
	buttons.append(button, mainMenu.button);

	return {
		title: "Connection",
		body: [name, about, buttons, refusal],
		setStatus: ({ connection, actions }: SessionStatus) => {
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
