// Commands: docs/design/core/bridge-window/control/actions.md

import { command } from "./command.js";

export const pause = command({ name: "pause", when: { phases: ["running"], reasons: { paused: "The run is paused" } } });
