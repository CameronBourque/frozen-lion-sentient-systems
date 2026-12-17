// Commands: docs/design/core/bridge-window/control/actions.md

import { DONE, NO_INPUT, command } from "./command.js";

export const pause = command({
	name: "pause",
	input: NO_INPUT,
	when: { phases: ["running"], reasons: { paused: "The run is paused" } },
	run: ({ runs }) => {
		runs.pause();

		return DONE;
	},
});
