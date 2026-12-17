// Commands: docs/design/core/bridge-window/control/actions.md

import { NO_INPUT, command } from "./command.js";

export const resume = command({ name: "resume", input: NO_INPUT, when: { phases: ["paused"], reasons: { running: "The run isn't paused" } } });
