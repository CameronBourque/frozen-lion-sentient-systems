// The sidebar: the frame left of the feed that holds the other frames, its
// close button, and the sliver at the window's left edge that opens it again.
// docs/design/core/bridge-window/sidebar.md has the design.

import { savedChoice } from "./saved.js";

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

// Draws the sidebar, hidden or shown as it was saved. The sliver shows only
// while the sidebar is hidden, and the CSS opens it under the pointer or the
// focus. Each button moves the focus to the one that shows next, so the
// focus never sits on a hidden button.
export function showSidebar(root: HTMLElement): void {
	const document = root.ownerDocument;
	const saved = savedChoice("sidebar", ["shown", "hidden"]);
	const frame = document.createElement("aside");
	const frames = document.createElement("div");
	const sliver = document.createElement("div");
	const close = iconButton(document, "sidebar-close", "‹", "Hide the sidebar");
	const open = iconButton(document, "sidebar-open", "›", "Show the sidebar");

	const setShown = (shown: boolean): void => {
		frame.hidden = !shown;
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

	frame.id = "sidebar-frame";
	frames.className = "frames";
	frame.append(close, frames);
	sliver.className = "sliver";
	sliver.append(open);
	root.replaceChildren(frame, sliver);
	setShown(saved.value === "shown");
}
