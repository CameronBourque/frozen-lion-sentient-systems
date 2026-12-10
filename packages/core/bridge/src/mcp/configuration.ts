// The text that a user pastes into an MCP client's settings to reach the
// bridge's MCP server, in each file format that clients read.
// docs/design/core/mcp-server/configuration.md has the design.

import { SERVER_NAME } from "./server.js";

export type McpConfigFormat = "json";

export interface McpConfiguration {
	format: McpConfigFormat;
	label: string;
	text: string;
}

// One row for each file format, not for each client, in the order a front end
// lists them. Each writes the server's entry for its URL.
const FORMATS: { format: McpConfigFormat; label: string; write: (url: string) => string }[] = [
	{ format: "json", label: "JSON", write: (url) => JSON.stringify({ mcpServers: { [SERVER_NAME]: { type: "http", url } } }, undefined, 2) },
];

export function mcpConfigurations(url: string): McpConfiguration[] {
	return FORMATS.map(({ format, label, write }) => ({ format, label, text: write(url) }));
}
