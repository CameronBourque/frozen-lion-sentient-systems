// Front ends: docs/design/core/bridge-window/launch.md

import type { Config } from "../config.js";
import type { Connection } from "./session-store.js";

export interface FrontEnd {
	keys: boolean;
	screen: "full" | "line";
	exitAfterStop: boolean;
	attachAtLaunch: boolean;
	connection: Connection;
}

export type FrontEndResult =
	| { ok: true; front: FrontEnd }
	| { ok: false; error: string };

export function frontEnd(terminal: { input: boolean; output: boolean }, started: { endTurnOnly: boolean; window: boolean; plain: boolean; settings: { config: Pick<Config, "connection"> } }): FrontEndResult {
	const { connection } = started.settings.config;
	const saved = connection === "" ? "none" : connection;

	if (started.window) {
		return { ok: true, front: { keys: false, screen: "line", exitAfterStop: false, attachAtLaunch: false, connection: saved } };
	}

	if (!terminal.input && !started.endTurnOnly) {
		return { ok: false, error: "The bridge has no terminal, so nobody could stop a run. Start it in a terminal" };
	}

	const keys = terminal.input;

	return { ok: true, front: { keys, screen: keys && terminal.output && !started.plain ? "full" : "line", exitAfterStop: !keys, attachAtLaunch: true, connection: started.endTurnOnly ? "agent" : saved } };
}
