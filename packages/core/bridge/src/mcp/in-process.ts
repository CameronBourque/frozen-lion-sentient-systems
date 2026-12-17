// In-process MCP: docs/design/core/mcp-server/transports.md

import { Client, InMemoryTransport } from "@modelcontextprotocol/client";
import type { McpServer } from "@modelcontextprotocol/server";
import type { JSONSchema7 } from "ai";
import packageJson from "../../package.json" with { type: "json" };
import type { ToolDefinition } from "../model/client.js";

const CLIENT_NAME = "sentient-systems-agent";

// Closing the client closes the server's side too.
export async function connectClient(server: McpServer): Promise<Client> {
	const [clientSide, serverSide] = InMemoryTransport.createLinkedPair();
	const client = new Client({ name: CLIENT_NAME, version: packageJson.version });

	await server.connect(serverSide);
	await client.connect(clientSide);

	return client;
}

// A tool with no description gets an empty one, which clients take.
export async function toolDefinitions(client: Client): Promise<ToolDefinition[]> {
	const { tools } = await client.listTools();

	return tools.map(({ name, description, inputSchema }) => ({ name, description: description ?? "", inputSchema: inputSchema as JSONSchema7 }));
}

export interface ToolOutput {
	text: string;
	isError: boolean;
}

// A call that can't reach the server throws, and the model reads why.
export async function callTool(client: Client, name: string, args: unknown): Promise<ToolOutput> {
	try {
		const result = await client.callTool({ name, arguments: args as Record<string, unknown> });
		const blocks = result.content as { type: string; text?: string }[];

		return { text: blocks.flatMap((block) => block.text ?? []).join("\n"), isError: result.isError === true };
	} catch (error) {
		return { text: String(error), isError: true };
	}
}
