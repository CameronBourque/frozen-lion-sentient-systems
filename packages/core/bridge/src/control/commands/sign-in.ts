// Commands: docs/design/core/bridge-window/control/actions.md

import { command, WHILE_IDLE } from "./command.js";

export const signIn = command({ name: "sign-in", when: { ...WHILE_IDLE, agentOnly: true, notWhileChecking: true, notWhileSigningIn: true } });
