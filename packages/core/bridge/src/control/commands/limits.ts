// Commands: docs/design/core/bridge-window/control/actions.md

import { command, EVERY_PHASE } from "./command.js";

export const setLimits = command({ name: "limits", when: { phases: EVERY_PHASE, agentOnly: true } });
