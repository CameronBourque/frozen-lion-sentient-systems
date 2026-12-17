// Commands: docs/design/core/bridge-window/control/actions.md

import { type Started, NO_INPUT, command, WHILE_IDLE } from "./command.js";

export const start = command({
	name: "start",
	input: NO_INPUT,
	when: { ...WHILE_IDLE, agentOnly: true, notWhileChecking: true, needsSetup: true, withinLimits: true },
	run: ({ runs }): Started => ({ ok: true, done: runs.start() }),
});
