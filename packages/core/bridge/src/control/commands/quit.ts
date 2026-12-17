// Commands: docs/design/core/bridge-window/control/actions.md

import { command, EVERY_PHASE } from "./command.js";

export const quit = command({ name: "quit", when: { phases: EVERY_PHASE, whileLaunching: true } });
