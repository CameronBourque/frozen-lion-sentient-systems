// MCP server: docs/design/core/mcp-server/README.md

import { McpServer } from "@modelcontextprotocol/server";
import packageJson from "../../package.json" with { type: "json" };
import { ACTION_SPECS } from "../actions/specs.js";
import { registerAction } from "./action.js";
import type { ToolContext } from "./context.js";
import { registerMemoryTools } from "./memory-tools.js";
import { registerStateTools } from "./state-tools.js";

export const SERVER_NAME = "sentient-systems";

// HTTP builds a server for each request, so a server holds no state.
export function createServer(context: ToolContext): McpServer {
	const server = new McpServer({ name: SERVER_NAME, version: packageJson.version });

	registerStateTools(server, context);

	for (const spec of ACTION_SPECS) {
		registerAction(server, context, spec);
	}

	registerMemoryTools(server, context);

	return server;
}
