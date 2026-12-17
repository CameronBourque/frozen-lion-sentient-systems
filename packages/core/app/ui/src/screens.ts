// Screens: docs/design/core/bridge-window/page/screens.md

import type { Connection, SessionStatus } from "../../../bridge/src/control/session-store.js";

// Hidden until the first status, so a run never flashes the Main menu.
export function showScreens(screens: Record<Connection, HTMLElement>): (status: SessionStatus) => void {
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
