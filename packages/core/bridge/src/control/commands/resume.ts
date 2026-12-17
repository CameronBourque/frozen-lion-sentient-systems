// Commands: docs/design/core/bridge-window/control/actions.md

import { command } from "./command.js";

export const resume = command({ name: "resume", when: { phases: ["paused"], reasons: { running: "The run isn't paused" } } });
