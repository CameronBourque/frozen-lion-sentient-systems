// Which front end drives the control layer: the console's keys, the bridge
// window, or nothing. docs/design/core/bridge-window/launch.md has the design.

import type { Config } from "../config.js";
import type { Connection } from "./runs.js";

// asks says whether the picker asks in the terminal. keys says whether the
// console reads keys, and screen whether it draws the full screen or prints
// lines. exitAfterStop says whether a stop exits the bridge.
// attachAtLaunch says whether the front end is attached as the bridge starts,
// and connection is who plays at launch, or none for the Main menu.
export interface FrontEnd {
	asks: boolean;
	keys: boolean;
	screen: "full" | "line";
	exitAfterStop: boolean;
	attachAtLaunch: boolean;
	connection: Connection;
}

export type FrontEndResult =
	| { ok: true; front: FrontEnd }
	| { ok: false; error: string };

// The window starts each run, and asks over the control API, so the terminal
// asks nothing even when there is one. It is attached once the control API
// listens, and opens on the saved connection, or the Main menu with none.
// Otherwise the console reads keys, and the bridge stays open between runs.
// It draws the full screen when the output is a terminal too, unless --plain
// asks for lines, and prints lines when nobody reads keys, since nobody could
// leave a menu in the pane.
// The console has no Main menu yet, so it ignores the saved connection. --mcp
// chooses MCP, whose client plays, so no run starts again. Without a
// terminal, only --end-turn-only launches, since it spends nothing, and it
// exits after its stop.
export function frontEnd(terminal: { input: boolean; output: boolean }, started: { mcp: boolean; endTurnOnly: boolean; window: boolean; plain: boolean; config: Pick<Config, "connection"> }): FrontEndResult {
	if (started.window) {
		const saved = started.config.connection;

		return { ok: true, front: { asks: false, keys: false, screen: "line", exitAfterStop: false, attachAtLaunch: false, connection: saved === "" ? "none" : saved } };
	}

	if (!terminal.input && !started.endTurnOnly) {
		return { ok: false, error: "The bridge has no terminal, so nobody could stop a run. Start it in a terminal" };
	}

	const keys = terminal.input && !started.mcp;

	return { ok: true, front: { asks: terminal.input, keys, screen: keys && terminal.output && !started.plain ? "full" : "line", exitAfterStop: !keys, attachAtLaunch: true, connection: started.mcp ? "mcp" : "agent" } };
}
