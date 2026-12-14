// The sidebar: the frame left of the feed that holds the other frames, its
// close button, and the sliver at the window's left edge that opens it again.
// docs/design/core/bridge-window/page/sidebar.md has the design.

import type { RunStatus } from "../../../bridge/src/control/runs.js";
import { savedChoice } from "./saved.js";

// A frame that the sidebar holds: its title, what it shows under the title,
// and the call that sets it from each status.
export interface SidebarFrame {
	title: string;
	body: HTMLElement[];
	setStatus(status: RunStatus): void;
}

function frameSection(document: Document, { title, body }: SidebarFrame): HTMLElement {
	const section = document.createElement("section");
	const heading = document.createElement("h2");

	section.className = "frame";
	heading.textContent = title;
	section.append(heading, ...body);

	return section;
}

function iconButton(document: Document, className: string, text: string, label: string): HTMLButtonElement {
	const button = document.createElement("button");

	button.type = "button";
	button.className = className;
	button.textContent = text;
	button.title = label;
	button.setAttribute("aria-label", label);
	button.setAttribute("aria-controls", "sidebar-frame");

	return button;
}

// Draws the sidebar with its frames, hidden or shown as it was saved, and
// returns the call that passes each status to the frames. The sliver shows
// only while the sidebar is hidden, and the CSS opens it under the pointer or
// the focus. Each button moves the focus to the one that shows next, so the
// focus never sits on a hidden button.
export function showSidebar(root: HTMLElement, frames: SidebarFrame[]): (status: RunStatus) => void {
	const document = root.ownerDocument;
	const saved = savedChoice("sidebar", ["shown", "hidden"]);
	const aside = document.createElement("aside");
	const frameList = document.createElement("div");
	const sliver = document.createElement("div");
	const close = iconButton(document, "sidebar-close", "‹", "Hide the sidebar");
	const open = iconButton(document, "sidebar-open", "›", "Show the sidebar");

	const setShown = (shown: boolean): void => {
		aside.hidden = !shown;
		sliver.hidden = shown;

		for (const button of [close, open]) {
			button.setAttribute("aria-expanded", String(shown));
		}
	};

	close.addEventListener("click", () => {
		setShown(false);
		saved.save("hidden");
		open.focus();
	});
	open.addEventListener("click", () => {
		setShown(true);
		saved.save("shown");
		close.focus();
	});

	aside.id = "sidebar-frame";
	frameList.className = "frames";
	frameList.append(...frames.map((each) => frameSection(document, each)));
	aside.append(close, frameList);
	sliver.className = "sliver";
	sliver.append(open);
	root.replaceChildren(aside, sliver);
	setShown(saved.value === "shown");

	return (status) => frames.forEach(({ setStatus }) => setStatus(status));
}
