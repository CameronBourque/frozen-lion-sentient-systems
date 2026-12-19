// Bridge window page: docs/design/core/bridge-window/README.md

import type { SessionStatus } from "../../../bridge/src/control/session-store.js";
import { connect, quitApp } from "./bridge.js";
import { showBridgeLine } from "./bridge-line.js";
import { connectionFrame } from "./connection-frame.js";
import { showFeed } from "./feed.js";
import { showHeader } from "./header.js";
import { limitsFrame } from "./limits-frame.js";
import { keepLink } from "./link.js";
import { showMainMenu } from "./main-menu.js";
import { mcpFrame } from "./mcp-frame.js";
import { showRunButtons } from "./run-buttons.js";
import { showScreens } from "./screens.js";
import { setupForm } from "./setup-form.js";
import { setupFrame } from "./setup-frame.js";
import { showSidebar } from "./sidebar.js";

function pageElement(id: string): HTMLElement {
	const element = document.getElementById(id);

	if (element === null) {
		throw new Error(`index.html has no #${id}`);
	}

	return element;
}

// The views draw once the bridge is found, since their buttons post to it.
const { request, findAgain } = await connect();
const runScreen = pageElement("run-screen");
// MCP shares the run's screen, so the feed is drawn once.
const setScreen = showScreens({ none: pageElement("main-menu"), agent: runScreen, mcp: runScreen });
const setMainMenu = showMainMenu(pageElement("main-menu"), request, () => quitApp());
const header = { fields: pageElement("status"), links: pageElement("links") };
const setRunButtons = showRunButtons(pageElement("run-buttons"), request);
const connection = connectionFrame(document, request);
const feedRoot = pageElement("feed");
const setup = setupForm(pageElement("setup-form"), feedRoot, request);
const setSidebar = showSidebar(pageElement("sidebar"), {
	agent: [connection, setupFrame(document, setup.open), limitsFrame(document, request)],
	mcp: [connection, mcpFrame(document)],
});
const feed = showFeed(feedRoot, request);

const statusViews: ((status: SessionStatus) => void)[] = [
	setScreen,
	setMainMenu,
	(status) => showHeader(header, status),
	setRunButtons,
	setSidebar,
	setup.setStatus,
	feed.setStatus,
];

await keepLink({
	request,
	findAgain,
	setLost: showBridgeLine(pageElement("bridge-line")),
	onEvent: (event) => {
		if (event.type === "status") {
			statusViews.forEach((setStatus) => setStatus(event.status));
		} else if (event.type === "feed") {
			feed.replace(event);
		} else {
			feed.add(event);
		}
	},
});
