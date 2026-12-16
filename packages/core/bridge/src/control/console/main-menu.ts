// The console's Main menu: a row for each connection, with what plays its
// turns, and Quit.
// docs/design/core/bridge-window/console/README.md has the design.

import type { Config, ConnectionKind } from "../../config.js";
import type { Ask } from "../../model/menu.js";
import { CONNECTIONS } from "../connections.js";
import type { Control } from "../runs.js";

export interface MainMenuIo {
	control: Pick<Control, "connect">;
	config: Pick<Config, "connection">;
	ask: Ask;
	warn: (text: string) => void;
}

// How the menu ended: a connection chosen, Quit, or Ctrl+C.
export type MainMenuOutcome = "chosen" | "quit" | "interrupted";

const KINDS = Object.keys(CONNECTIONS) as ConnectionKind[];

// What plays the turns lines up four spaces after the longest name.
const ABOUT_COLUMN = Math.max(...KINDS.map((kind) => CONNECTIONS[kind].label.length)) + 4;

const ROWS = [...KINDS.map((kind) => `${CONNECTIONS[kind].label.padEnd(ABOUT_COLUMN)}${CONNECTIONS[kind].about}`), "Quit"];

// The menu starts on the saved connection, which a return to the Main menu
// keeps, so Enter chooses the last one again. It has no back row, since it is
// the console's first screen. A refused choice warns with the reasons, and
// the menu asks again on the same row.
export async function askMainMenu({ control, config, ask, warn }: MainMenuIo): Promise<MainMenuOutcome> {
	let start = config.connection === "" ? 0 : KINDS.indexOf(config.connection);

	for (;;) {
		const row = await ask("Who plays the turns?", ROWS, start);

		if (row === undefined) {
			return "interrupted";
		}

		if (row === KINDS.length) {
			return "quit";
		}

		const chosen = control.connect(KINDS[row], { save: true });

		if (chosen.ok) {
			return "chosen";
		}

		warn(`${CONNECTIONS[KINDS[row]].label} can't be chosen now: ${chosen.errors.join(". ")}`);
		start = row;
	}
}
