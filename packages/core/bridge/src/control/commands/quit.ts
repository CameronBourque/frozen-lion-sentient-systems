// Commands: docs/design/core/bridge-window/control/actions.md

import { type Started, REASON_INPUT, command, ANY_TIME } from "./command.js";

export const quit = command({
	name: "quit",
	input: REASON_INPUT,
	when: ANY_TIME,
	run: ({ runs }, { reason }): Started => ({ ok: true, done: runs.quit(reason) }),
});
