// Commands: docs/design/core/bridge-window/control/actions.md

import { command, WHILE_IDLE } from "./command.js";

export const toMainMenu = command({ name: "main-menu", when: { ...WHILE_IDLE, needsConnection: true, notWhileChecking: true, notWhileSigningIn: true } });
