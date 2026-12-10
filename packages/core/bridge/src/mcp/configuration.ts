// The text that a user pastes into an MCP client's settings to reach the
// bridge's MCP server, in each file type and shape that clients read.
// docs/design/core/mcp-server/configuration.md has the design.

import YAML from "yaml";
import { SERVER_NAME } from "./server.js";

export type McpFileType = "json" | "toml" | "yaml";

export interface McpShape {
	shape: string;
	clients: string[];
	text: string;
}

export interface McpConfiguration {
	fileType: McpFileType;
	label: string;
	shapes: McpShape[];
}

interface ShapeRow {
	shape: string;
	clients: string[];
	write: (url: string) => string;
}

const json = (value: unknown): string => JSON.stringify(value, undefined, 2);

const yaml = (value: unknown): string => YAML.stringify(value).trimEnd();

// One row for each shape, named for its keys and not for a client, grouped
// by file type in the order a front end lists them. Within a file type, the
// shape that the most clients read comes first.
// docs/findings/mcp-client-configs.md has each client's shape.
const FILE_TYPES: { fileType: McpFileType; label: string; shapes: ShapeRow[] }[] = [
	{
		fileType: "json",
		label: "JSON",
		shapes: [
			{ shape: 'mcpServers, type "http"', clients: ["Claude Code", "VS Code (Copilot agent)", "Cursor"], write: (url) => json({ mcpServers: { [SERVER_NAME]: { type: "http", url } } }) },
			{ shape: "mcpServers, serverUrl", clients: ["Windsurf"], write: (url) => json({ mcpServers: { [SERVER_NAME]: { serverUrl: url } } }) },
			{ shape: "mcpServers, httpUrl", clients: ["Gemini CLI"], write: (url) => json({ mcpServers: { [SERVER_NAME]: { httpUrl: url } } }) },
			{ shape: 'mcpServers, type "streamableHttp"', clients: ["Cline"], write: (url) => json({ mcpServers: { [SERVER_NAME]: { type: "streamableHttp", url } } }) },
			{ shape: 'servers, type "http"', clients: ["VS Code (older editor format)"], write: (url) => json({ servers: { [SERVER_NAME]: { type: "http", url } } }) },
			{ shape: 'mcp.servers, type "remote"', clients: ["opencode"], write: (url) => json({ mcp: { servers: { [SERVER_NAME]: { type: "remote", url, oauth: false } } } }) },
			{ shape: "context_servers", clients: ["Zed"], write: (url) => json({ context_servers: { [SERVER_NAME]: { url } } }) },
		],
	},
	{
		fileType: "toml",
		label: "TOML",
		// A JSON string is a TOML basic string, and the server's name is a bare
		// key.
		shapes: [{ shape: "mcp_servers", clients: ["Codex CLI"], write: (url) => `[mcp_servers.${SERVER_NAME}]\nurl = ${JSON.stringify(url)}` }],
	},
	{
		fileType: "yaml",
		label: "YAML",
		shapes: [
			{ shape: 'mcpServers list, type "streamable-http"', clients: ["Continue"], write: (url) => yaml({ mcpServers: [{ name: SERVER_NAME, type: "streamable-http", url }] }) },
			{ shape: 'extensions, type "streamable_http"', clients: ["Goose"], write: (url) => yaml({ extensions: { [SERVER_NAME]: { name: SERVER_NAME, type: "streamable_http", enabled: true, uri: url } } }) },
		],
	},
];

export function mcpConfigurations(url: string): McpConfiguration[] {
	return FILE_TYPES.map(({ fileType, label, shapes }) => ({
		fileType,
		label,
		shapes: shapes.map(({ shape, clients, write }) => ({ shape, clients, text: write(url) })),
	}));
}
