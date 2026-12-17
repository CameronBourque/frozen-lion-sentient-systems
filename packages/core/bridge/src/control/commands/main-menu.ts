// Commands: docs/design/core/bridge-window/control/actions.md

import { NO_INPUT, command, WHILE_IDLE } from "./command.js";

export const toMainMenu = command({
	name: "main-menu",
	input: NO_INPUT,
	when: { ...WHILE_IDLE, needsConnection: true, notWhileChecking: true, notWhileSigningIn: true },
	run: ({ connection }) => connection.toMainMenu(),
});
