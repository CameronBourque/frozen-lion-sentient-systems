// The bridge window's page, which esbuild bundles into ui/dist/.
// docs/design/core/bridge-window/README.md has the design.

import type { RunStatus } from "../../../bridge/src/control/runs.js";
import { connect } from "./bridge.js";

const request = await connect();
const status = await request("/status").then((response) => response.json() as Promise<RunStatus>);

console.info(`Connected to the bridge, which is ${status.phase}`);
