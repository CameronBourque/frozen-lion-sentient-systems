// Commands: docs/design/core/bridge-window/control/actions.md

import { REASON_INPUT, command, EVERY_PHASE } from "./command.js";

export const quit = command({ name: "quit", input: REASON_INPUT, when: { phases: EVERY_PHASE, whileLaunching: true } });
