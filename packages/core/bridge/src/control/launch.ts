// The order the bridge launches in, for every front end. The launch order in
// docs/design/core/bridge-window/launch.md has the design.

import type { FrontEnd } from "./front-end.js";
import type { Control } from "./runs.js";

// connect connects to the game, and serves the control API when asked to.
// readKeys applies the saved setup and starts the console's key reader.
export interface LaunchSteps {
	front: FrontEnd;
	control: Pick<Control, "ready" | "start">;
	endTurnOnly: boolean;
	connect: () => void;
	readKeys: () => void;
}

// The bridge connects first, so the game loads while the Main menu or the
// picker asks. The control layer starts on the front end's connection, and the
// console is attached before its keys, since a setup applies only once a front
// end is. Only --end-turn-only starts a run at launch, since it spends nothing,
// and the window starts its own runs.
export async function launch({ front, control, endTurnOnly, connect, readKeys }: LaunchSteps): Promise<void> {
	connect();

	if (front.attachAtLaunch) {
		control.ready();
	}

	if (front.keys) {
		readKeys();
	}

	if (endTurnOnly && front.attachAtLaunch) {
		await control.start();
	}
}
