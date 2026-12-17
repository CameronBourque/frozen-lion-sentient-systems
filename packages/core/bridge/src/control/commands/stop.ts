// Commands: docs/design/core/bridge-window/control/actions.md

import { REASON_INPUT, command } from "./command.js";

export const stop = command({ name: "stop", input: REASON_INPUT, when: { phases: ["running", "paused"] } });
