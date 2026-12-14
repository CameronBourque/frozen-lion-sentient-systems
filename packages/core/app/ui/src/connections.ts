// Each connection's name, what plays its turns, and its switch, for the Main
// menu and the Connection frame.
// docs/design/core/bridge-window/page/screens.md has the design.

import type { ConnectionKind } from "../../../bridge/src/control/runs.js";

interface ConnectionChoice {
	kind: ConnectionKind;
	label: string;
	about: string;
	switchTo: string;
	other: ConnectionKind;
}

// The Main menu lists them in this order.
export const CONNECTIONS: Record<ConnectionKind, ConnectionChoice> = {
	agent: { kind: "agent", label: "Built-in agent", about: "A model plays each turn, with the setup and limits you choose here.", switchTo: "Switch to the built-in agent", other: "mcp" },
	mcp: { kind: "mcp", label: "MCP", about: "An MCP client that you prompt, such as Claude Code, plays the turns with the bridge's tools.", switchTo: "Switch to MCP", other: "agent" },
};
