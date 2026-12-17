// Launch order: docs/design/core/bridge-window/launch.md#order

import { ended } from "./commands/command.js";
import type { FrontEnd } from "./front-end.js";
import type { Control } from "./control.js";

export interface LaunchSteps {
	front: FrontEnd;
	control: Pick<Control, "ready" | "call">;
	endTurnOnly: boolean;
	connect: () => void;
	readKeys: () => void;
}

export async function launch({ front, control, endTurnOnly, connect, readKeys }: LaunchSteps): Promise<void> {
	connect();

	if (front.attachAtLaunch) {
		control.ready();
	}

	if (front.keys) {
		readKeys();
	}

	if (endTurnOnly && front.attachAtLaunch) {
		await ended(control.call("start", {}));
	}
}
