// Commands: docs/design/core/bridge-window/control/actions.md

import { command } from "./command.js";

export const stop = command({ name: "stop", when: { phases: ["running", "paused"] } });
