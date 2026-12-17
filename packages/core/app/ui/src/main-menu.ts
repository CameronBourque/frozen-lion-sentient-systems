// The Main menu: the screen that chooses who plays the turns, the built-in
// agent or an MCP client, and the errors of a choice the bridge refused.
// docs/design/core/bridge-window/page/screens.md has the design.

import type { RunStatus } from "../../../bridge/src/control/runs.js";
import { CONNECTIONS } from "../../../bridge/src/control/connections.js";
import { actionButton } from "./action-button.js";
import { type BridgeRequest, post } from "./bridge.js";

function choiceElement(document: Document, button: HTMLButtonElement, about: string): HTMLElement {
	const choice = document.createElement("div");
	const text = document.createElement("p");

	choice.className = "choice";
	text.textContent = about;
	choice.append(button, text);

	return choice;
}

// Draws the menu once, and returns the call that sets it from a status. Both
// buttons follow the connect action, so they stay off until the first status.
// A status event clears the refusal, since the call's reason may no longer
// hold.
export function showMainMenu(root: HTMLElement, request: BridgeRequest): (status: RunStatus) => void {
	const document = root.ownerDocument;
	const title = document.createElement("h1");
	const question = document.createElement("p");
	const refusal = document.createElement("p");
	const buttons = Object.values(CONNECTIONS).map(({ kind, label, about }) => {
		const { button, setAction } = actionButton(document, label);

		button.addEventListener("click", () => void post(request, "/connection", { kind }).then((errors) => {
			refusal.textContent = errors.join(" ");
		}));

		return { setAction, element: choiceElement(document, button, about) };
	});

	title.textContent = "Sentient Systems";
	question.className = "question";
	question.textContent = "Who plays the turns?";
	refusal.className = "refusal";
	refusal.setAttribute("role", "status");
	root.replaceChildren(title, question, ...buttons.map(({ element }) => element), refusal);

	return ({ actions }) => {
		refusal.textContent = "";

		for (const { setAction } of buttons) {
			setAction(actions.connect);
		}
	};
}
