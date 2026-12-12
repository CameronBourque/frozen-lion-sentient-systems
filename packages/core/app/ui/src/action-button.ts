// A button for a control call, which is on while its action in the status
// acts, and off with the action's reason as its title the rest of the time.
// docs/design/core/bridge-window/status-view.md has the design.

import type { Action } from "../../../bridge/src/control/actions.js";

interface ActionButton {
	button: HTMLButtonElement;
	setAction(action: Action): void;
}

// The button is off until the first status sets it. The caller adds what a
// click does, since only some buttons post their call.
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
