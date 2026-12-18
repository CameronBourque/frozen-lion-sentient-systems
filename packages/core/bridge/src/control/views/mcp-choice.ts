// MCP state and choice: docs/design/core/bridge-window/console/mcp-screens.md

import type { McpConfiguration, McpShape } from "../../mcp/configuration.js";
import type { McpServerState } from "../mcp-server.js";

export function mcpStateNote(server: McpServerState): string {
	switch (server.state) {
		case "off": return "The MCP server is off.";
		case "starting": return "The MCP server is starting.";
		case "failed": return `The MCP server couldn't start: ${server.reason}. To try again, go back to the Main menu, then choose MCP.`;
		case "serving": return "";
	}
}

export interface McpChoice {
	fileType: string;
	shapes: Map<string, string>;
}

export const firstMcpChoice = (): McpChoice => ({ fileType: "json", shapes: new Map() });

export function chosenIn(configurations: McpConfiguration[], choice: McpChoice): { configuration: McpConfiguration; shape: McpShape } {
	const configuration = configurations.find(({ fileType }) => fileType === choice.fileType) ?? configurations[0];
	const shape = configuration.shapes.find((each) => each.shape === choice.shapes.get(configuration.fileType)) ?? configuration.shapes[0];

	return { configuration, shape };
}
