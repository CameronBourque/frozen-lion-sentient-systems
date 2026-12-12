// The bridge window's page, which esbuild bundles into ui/dist/.
// docs/design/core/bridge-window/README.md has the design.

import { connect } from "./bridge.js";
import { readEvents } from "./events.js";
import { showFeed } from "./feed.js";
import { showHeader } from "./header.js";
import { showRunButtons } from "./run-buttons.js";
import { showSidebar } from "./sidebar.js";

// An element that index.html holds.
function pageElement(id: string): HTMLElement {
	const element = document.getElementById(id);

	if (element === null) {
		throw new Error(`index.html has no #${id}`);
	}

	return element;
}

const fields = pageElement("status");
const buttons = pageElement("run-buttons");

showSidebar(pageElement("sidebar"));

const feed = showFeed(pageElement("feed"));
const request = await connect();
const setRunButtons = showRunButtons(buttons, request);

for await (const event of readEvents(await request("/events"))) {
	if (event.type === "status") {
		showHeader(fields, event.status);
		setRunButtons(event.status);
		feed.setStatus(event.status);
	} else if (event.type === "feed") {
		feed.replace(event);
	} else {
		feed.add(event.record);
	}
}
