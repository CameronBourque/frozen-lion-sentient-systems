// Tests: docs/design/core/bridge-window/control/session.md#mcp-server-state

import { vi } from "vitest";
import type { McpServerState, StartMcp } from "../../src/control/mcp-server.js";
import type { GameClient } from "../../src/game/client.js";
import { Logger } from "../../src/log.js";
import { mcpConfigurations } from "../../src/mcp/configuration.js";
import type { ToolContext } from "../../src/mcp/context.js";
import { memoryAt } from "../memory/memory-at.js";

export const MCP_URL = "http://127.0.0.1:3000/mcp";

export const SERVING: McpServerState = { state: "serving", url: MCP_URL, configurations: mcpConfigurations(MCP_URL) };

// No test calls a tool, so the context needs no game.
export function toolContext(): ToolContext {
	return { client: {} as GameClient, player: () => Promise.resolve({ ok: false, error: "No game" }), memory: memoryAt(() => ""), logger: new Logger("error") };
}

// Serves at MCP_URL with no port, and records each close.
export function fakeMcp(): { startMcp: StartMcp; close: ReturnType<typeof vi.fn> } {
	const close = vi.fn(() => Promise.resolve());

	return { startMcp: () => Promise.resolve({ ok: true, http: { url: MCP_URL, close } }), close };
}
