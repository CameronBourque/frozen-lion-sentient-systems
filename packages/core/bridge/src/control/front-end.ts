// Which front end drives the control layer: the console's keys, the bridge
// window, or nothing. docs/design/core/bridge-window/launch.md has the design.

import type { ConnectionKind } from "./runs.js";

// asks says whether the picker asks in the terminal. keys says whether the
// console reads keys. exitAfterStop says whether a stop exits the bridge.
// attachAtLaunch says whether the front end is attached as the bridge starts,
// and connection is who plays once it is, or undefined to wait for the Main
// menu. startAtLaunch says whether the bridge starts a run as it starts.
export interface FrontEnd {
	asks: boolean;
	keys: boolean;
	exitAfterStop: boolean;
	attachAtLaunch: boolean;
	connection: ConnectionKind | undefined;
	startAtLaunch: boolean;
}

// The window starts each run, and asks over the control API, so the terminal
// asks nothing even when there is one. It is attached once the control API
// listens, and chooses the connection itself. Otherwise the console reads
// keys, and the bridge stays open between runs, only in a terminal. --turns
// plays one run for a script or a live test, and --mcp chooses MCP, whose
// client plays, so no run starts again. A run starts at launch only where
// nobody can press Start, and with --end-turn-only.
export function frontEnd(terminal: boolean, started: { turns: number | undefined; mcp: boolean; endTurnOnly: boolean; window: boolean }): FrontEnd {
	if (started.window) {
		return { asks: false, keys: false, exitAfterStop: false, attachAtLaunch: false, connection: undefined, startAtLaunch: false };
	}

	const keys = terminal && started.turns === undefined && !started.mcp;

	return { asks: terminal, keys, exitAfterStop: !keys, attachAtLaunch: true, connection: started.mcp ? "mcp" : "agent", startAtLaunch: !keys || started.endTurnOnly };
}
