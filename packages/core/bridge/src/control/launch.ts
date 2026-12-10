// The order the bridge launches in, for every front end. The launch order in
// docs/design/core/bridge-window/console.md has the design.

import type { FrontEnd } from "./front-end.js";
import type { Control } from "./runs.js";

// connect connects to the game, and serves MCP or the control API when asked
// to. setUp applies the setup at launch, and is false once the person leaves
// the picker. readKeys starts the console's key reader.
export interface LaunchSteps {
	front: FrontEnd;
	control: Pick<Control, "ready" | "connect" | "start" | "quit">;
	connect: () => void;
	setUp: () => Promise<boolean>;
	readKeys: () => void;
}

// The bridge connects first, so the game loads while the picker asks. The
// console is attached and chooses its connection before its setup, since a
// setup applies only once a front end is and only for the built-in agent. Its
// keys are read after, so the picker reads them alone.
export async function launch({ front, control, connect, setUp, readKeys }: LaunchSteps): Promise<void> {
	connect();

	if (front.attachAtLaunch) {
		control.ready();
	}

	if (front.connection !== undefined) {
		control.connect(front.connection);
	}

	if (!(await setUp())) {
		await control.quit("The picker was closed");

		return;
	}

	if (front.keys) {
		readKeys();
	}

	if (front.startAtLaunch) {
		await control.start();
	}
}
