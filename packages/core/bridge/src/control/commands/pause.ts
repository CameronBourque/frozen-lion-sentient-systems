// Commands: docs/design/core/bridge-window/control/actions.md

import { NO_INPUT, command } from "./command.js";

export const pause = command({ name: "pause", input: NO_INPUT, when: { phases: ["running"], reasons: { paused: "The run is paused" } } });
