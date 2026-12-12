// The sidebar's Limits frame: each limit that the session sets, with its
// value, and a mark on each one set for this session.
// docs/design/core/bridge-window/sidebar.md has the design.

import { LIMIT_ROW_NAMES, limitRow, shownValue } from "../../../bridge/src/control/limit-rows.js";
import type { LimitName, LimitsStatus } from "../../../bridge/src/control/limits.js";
import type { SidebarFrame } from "./sidebar.js";

// The label, then the value under it, since the sidebar is too narrow for
// both on one line.
function limitRows(document: Document, limits: LimitsStatus, name: LimitName): HTMLElement[] {
	const term = document.createElement("dt");
	const detail = document.createElement("dd");

	term.textContent = limitRow(name).label;
	detail.textContent = shownValue(limits, name);

	if (limits.overrides.includes(name)) {
		const mark = document.createElement("span");

		mark.className = "override";
		mark.textContent = "set for this session";
		detail.append(mark);
	}

	return [term, detail];
}

// The list is empty until the first status, and each status replaces it.
export function limitsFrame(document: Document): SidebarFrame {
	const list = document.createElement("dl");

	list.className = "limits";

	return {
		title: "Limits",
		body: [list],
		setStatus: ({ limits }) => {
			list.replaceChildren(...LIMIT_ROW_NAMES.flatMap((name) => limitRows(document, limits, name)));
		},
	};
}
