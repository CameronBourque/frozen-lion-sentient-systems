// Commands: docs/design/core/bridge-window/control/actions.md

import { command, WHILE_IDLE } from "./command.js";

export const start = command({ name: "start", when: { ...WHILE_IDLE, agentOnly: true, notWhileChecking: true, needsSetup: true, withinLimits: true } });
