// Commands: docs/design/core/bridge-window/control/actions.md

import { type Started, REASON_INPUT, command } from "./command.js";

export const stop = command({
	name: "stop",
	input: REASON_INPUT,
	when: { phases: ["running", "paused"] },
	run: ({ runs }, { reason }): Started => ({ ok: true, done: runs.stop(reason) }),
});
