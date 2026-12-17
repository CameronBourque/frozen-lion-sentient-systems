// Action buttons: docs/design/core/bridge-window/page/header.md

import type { Action } from "../../../bridge/src/control/actions.js";

interface ActionButton {
	button: HTMLButtonElement;
	setAction(action: Action): void;
}

// The caller adds what a click does, since only some buttons post.
export function actionButton(document: Document, label: string): ActionButton {
	const button = document.createElement("button");

	button.type = "button";
	button.textContent = label;
	button.disabled = true;

	return {
		button,
		setAction: (action) => {
			button.disabled = !action.acts;
			button.title = action.acts ? "" : action.reason;
		},
	};
}
