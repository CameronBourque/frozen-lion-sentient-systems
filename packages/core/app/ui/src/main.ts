// The bridge window's page, which esbuild bundles into ui/dist/.
// docs/design/core/bridge-window/README.md has the design.

import { connect } from "./bridge.js";
import { readEvents } from "./events.js";

const request = await connect();

for await (const event of readEvents(await request("/events"))) {
	console.info(event);
}
