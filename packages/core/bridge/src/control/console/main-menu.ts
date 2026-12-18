// Main menu: docs/design/core/bridge-window/console/README.md#main-menu

import type { Config, ConnectionKind } from "../../config.js";
import type { Ask } from "../../model/menu.js";
import { CONNECTIONS } from "../views/connections.js";
import type { Control } from "../control.js";

export interface MainMenuIo {
	control: Pick<Control, "call">;
	config: Pick<Config, "connection">;
	ask: Ask;
	warn: (text: string) => void;
}

export type MainMenuOutcome = "chosen" | "quit" | "interrupted";

const KINDS = Object.keys(CONNECTIONS) as ConnectionKind[];

const ABOUT_COLUMN = Math.max(...KINDS.map((kind) => CONNECTIONS[kind].label.length)) + 4;

const ROWS = [...KINDS.map((kind) => `${CONNECTIONS[kind].label.padEnd(ABOUT_COLUMN)}${CONNECTIONS[kind].about}`), "Quit"];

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

		const chosen = await control.call("connect", { kind: KINDS[row] });

		if (chosen.ok) {
			return "chosen";
		}

		warn(`${CONNECTIONS[KINDS[row]].label} can't be chosen now: ${chosen.errors.join(". ")}`);
		start = row;
	}
}
