// Commands: docs/design/core/bridge-window/control/actions.md

import { command, WHILE_IDLE } from "./command.js";

export const connect = command({ name: "connect", when: { ...WHILE_IDLE, notWhileChecking: true, notWhileSigningIn: true } });
