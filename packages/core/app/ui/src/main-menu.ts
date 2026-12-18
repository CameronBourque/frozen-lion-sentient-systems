// Main menu: docs/design/core/bridge-window/page/screens.md

import type { SessionStatus } from "../../../bridge/src/control/session-store.js";
import { CONNECTIONS } from "../../../bridge/src/control/views/connections.js";
import { actionButton } from "./action-button.js";
import { type BridgeRequest, call } from "./bridge.js";

function choiceElement(document: Document, button: HTMLButtonElement, about: string): HTMLElement {
	const choice = document.createElement("div");
	const text = document.createElement("p");

	choice.className = "choice";
	text.textContent = about;
	choice.append(button, text);

	return choice;
}

// A status event clears the refusal, since its reason may no longer hold.
export function showMainMenu(root: HTMLElement, request: BridgeRequest, quit: () => Promise<string[]>): (status: SessionStatus) => void {
	const document = root.ownerDocument;
	const title = document.createElement("h1");
	const question = document.createElement("p");
	const refusal = document.createElement("p");
	const buttons = Object.values(CONNECTIONS).map(({ kind, label, about }) => {
		const { button, setAction } = actionButton(document, label);

		button.addEventListener("click", () => void call(request, "connect", { kind }).then(({ errors }) => {
			refusal.textContent = errors.join(" ");
		}));

		return { setAction, element: choiceElement(document, button, about) };
	});
	const quitButton = actionButton(document, "Quit");

	quitButton.button.className = "quit";
	quitButton.button.addEventListener("click", () => void quit().then((errors) => {
		refusal.textContent = errors.join(" ");
	}));
	title.textContent = "Sentient Systems";
	question.className = "question";
	question.textContent = "Who plays the turns?";
	refusal.className = "refusal";
	refusal.setAttribute("role", "status");
	root.replaceChildren(title, question, ...buttons.map(({ element }) => element), quitButton.button, refusal);

	return ({ actions }) => {
		refusal.textContent = "";

		for (const { setAction } of buttons) {
			setAction(actions.connect);
		}

		quitButton.setAction(actions.quit);
	};
}
