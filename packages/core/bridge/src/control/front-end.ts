// Which front end drives the control layer: the console's keys, the bridge
// window, or nothing. docs/design/core/bridge-window/launch.md has the design.

import type { ConnectionKind } from "../config.js";

// asks says whether the picker asks in the terminal. keys says whether the
// console reads keys. exitAfterStop says whether a stop exits the bridge.
// attachAtLaunch says whether the front end is attached as the bridge starts,
// and connection is who plays once it is, or undefined to wait for the Main
// menu.
export interface FrontEnd {
	asks: boolean;
	keys: boolean;
	exitAfterStop: boolean;
	attachAtLaunch: boolean;
	connection: ConnectionKind | undefined;
}

export type FrontEndResult =
	| { ok: true; front: FrontEnd }
	| { ok: false; error: string };

// The window starts each run, and asks over the control API, so the terminal
// asks nothing even when there is one. It is attached once the control API
// listens, and chooses the connection itself. Otherwise the console reads
// keys, and the bridge stays open between runs. --mcp chooses MCP, whose
// client plays, so no run starts again. Without a terminal, only
// --end-turn-only launches, since it spends nothing, and it exits after its
// stop.
export function frontEnd(terminal: boolean, started: { mcp: boolean; endTurnOnly: boolean; window: boolean }): FrontEndResult {
	if (started.window) {
		return { ok: true, front: { asks: false, keys: false, exitAfterStop: false, attachAtLaunch: false, connection: undefined } };
	}

	if (!terminal && !started.endTurnOnly) {
		return { ok: false, error: "The bridge has no terminal, so nobody could stop a run. Start it in a terminal" };
	}

	const keys = terminal && !started.mcp;

	return { ok: true, front: { asks: terminal, keys, exitAfterStop: !keys, attachAtLaunch: true, connection: started.mcp ? "mcp" : "agent" } };
}
