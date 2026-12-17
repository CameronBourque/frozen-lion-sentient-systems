// Sidebar: docs/design/core/bridge-window/page/sidebar.md

import type { ConnectionKind } from "../../../bridge/src/config.js";
import type { SessionStatus } from "../../../bridge/src/control/session-store.js";
import { savedChoice } from "./saved.js";

export interface SidebarFrame {
	title: string;
	body: HTMLElement[];
	setStatus(status: SessionStatus): void;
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

// Every frame gets each status, so one that shows again is current.
export function showSidebar(root: HTMLElement, framesFor: Record<ConnectionKind, SidebarFrame[]>): (status: SessionStatus) => void {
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
	const frames = [...new Set([...framesFor.agent, ...framesFor.mcp])];
	const sections = new Map(frames.map((each) => [each, frameSection(document, each)]));

	const showFramesOf = (connection: ConnectionKind): void => {
		const shown = new Set(framesFor[connection]);

		sections.forEach((section, each) => {
			section.hidden = !shown.has(each);
		});
	};

	frameList.append(...sections.values());
	showFramesOf("agent");
	aside.append(close, frameList);
	sliver.className = "sliver";
	sliver.append(open);
	root.replaceChildren(aside, sliver);
	setShown(saved.value === "shown");

	return (status) => {
		frames.forEach(({ setStatus }) => setStatus(status));

		if (status.connection !== "none") {
			showFramesOf(status.connection);
		}
	};
}
