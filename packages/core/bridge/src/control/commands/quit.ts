// Commands: docs/design/core/bridge-window/control/actions.md

import { type Started, REASON_INPUT, command, EVERY_PHASE } from "./command.js";

export const quit = command({
	name: "quit",
	input: REASON_INPUT,
	when: { phases: EVERY_PHASE, whileLaunching: true },
	run: ({ runs }, { reason }): Started => ({ ok: true, done: runs.quit(reason) }),
});
