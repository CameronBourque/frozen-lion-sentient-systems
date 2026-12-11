// The bridge window's page, which esbuild bundles into ui/dist/.
// docs/design/core/bridge-window/README.md has the design.

import { connect } from "./bridge.js";
import { readEvents } from "./events.js";
import { showHeader } from "./header.js";

const fields = document.querySelector<HTMLElement>("#status");

if (fields === null) {
	throw new Error("index.html has no #status list for the header");
}

const request = await connect();

for await (const event of readEvents(await request("/events"))) {
	if (event.type === "status") {
		showHeader(fields, event.status);
	}
}
