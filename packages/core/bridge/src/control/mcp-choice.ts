// What both front ends say about the MCP server's state, and the file type
// and shape the user chose to show in the Connection help.
// docs/design/core/bridge-window/console/mcp-screens.md has the design.

import type { McpConfiguration, McpShape } from "../mcp/configuration.js";
import type { McpServerState } from "./mcp-server.js";

// The sentence for each state but serving, which shows the configuration.
export function mcpStateNote(server: McpServerState): string {
	switch (server.state) {
		case "off": return "The MCP server is off.";
		case "starting": return "The MCP server is starting.";
		case "failed": return `The MCP server couldn't start: ${server.reason}. To try again, go back to the Main menu, then choose MCP.`;
		case "serving": return "";
	}
}

// The chosen file type and, for each file type, its chosen shape.
export interface McpChoice {
	fileType: string;
	shapes: Map<string, string>;
}

// Starts on JSON, the first file type, with no shape chosen yet.
export const firstMcpChoice = (): McpChoice => ({ fileType: "json", shapes: new Map() });

// A choice that the configurations no longer hold falls back to the first.
export function chosenIn(configurations: McpConfiguration[], choice: McpChoice): { configuration: McpConfiguration; shape: McpShape } {
	const configuration = configurations.find(({ fileType }) => fileType === choice.fileType) ?? configurations[0];
	const shape = configuration.shapes.find((each) => each.shape === choice.shapes.get(configuration.fileType)) ?? configuration.shapes[0];

	return { configuration, shape };
}
