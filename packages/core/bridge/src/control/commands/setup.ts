// Commands: docs/design/core/bridge-window/control/actions.md

import { command, WHILE_IDLE } from "./command.js";

export const applySetup = command({ name: "setup", when: { ...WHILE_IDLE, agentOnly: true, notWhileChecking: true, notWhileSigningIn: true } });
