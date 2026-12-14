// Shows the page's one screen for the connection in the status: the Main menu
// while none is chosen, and the run's screen otherwise.
// docs/design/core/bridge-window/page/screens.md has the design.

import type { Connection, RunStatus } from "../../../bridge/src/control/runs.js";

// Every screen stays hidden until the first status, so a page that opens
// during a run never shows the Main menu first. When the screen that held the
// focus hides, the focus moves to the one that shows, so it never sits on a
// hidden button.
export function showScreens(screens: Record<Connection, HTMLElement>): (status: RunStatus) => void {
	const all = new Set(Object.values(screens));

	for (const screen of all) {
		screen.hidden = true;
		screen.tabIndex = -1;
	}

	return ({ connection }) => {
		const shown = screens[connection];

		if (!shown.hidden) {
			return;
		}

		const focused = [...all].some((screen) => screen.contains(screen.ownerDocument.activeElement));

		for (const screen of all) {
			screen.hidden = screen !== shown;
		}

		if (focused) {
			shown.focus();
		}
	};
}
