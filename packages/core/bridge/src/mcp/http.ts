// Serves the MCP server over Streamable HTTP while the connection is MCP, so
// Claude Code and the MCP Inspector share the bridge's one tuner connection.
// docs/design/core/mcp-server/transports.md has the design.

import { createServer as createHttpServer } from "node:http";
import type { AddressInfo } from "node:net";
import { localhostHostValidation, localhostOriginValidation, toNodeHandler } from "@modelcontextprotocol/node";
import { createMcpHandler } from "@modelcontextprotocol/server";
import { createServer } from "./server.js";
import type { ToolContext } from "./context.js";

// Loopback only, so no other machine can call the tools.
const MCP_HOST = "127.0.0.1";
const MCP_PATH = "/mcp";

export interface McpHttp {
	url: string;
	close: () => Promise<void>;
}

export type McpHttpResult =
	| { ok: true; http: McpHttp }
	| { ok: false; reason: string };

// Starts the HTTP server on a port, or on a free one for port 0. If the port
// can't be used, warns and returns the reason, and the bridge keeps running
// without it.
export function startMcpHttp(port: number, context: ToolContext): Promise<McpHttpResult> {
	const { logger } = context;
	const onerror = (error: Error): void => logger.warn("mcp_request_failed", `An MCP request failed: ${error.message}`, { reason: error.message });
	const mcp = createMcpHandler(() => createServer(context), { onerror });
	const handle = toNodeHandler(mcp, { onerror });
	// The Host and Origin checks stop a web page from reaching the tools
	// through DNS rebinding.
	const validateHost = localhostHostValidation();
	const validateOrigin = localhostOriginValidation();
	const server = createHttpServer((req, res) => {
		if (!validateHost(req, res) || !validateOrigin(req, res)) {
			return;
		}

		if (new URL(req.url ?? "/", "http://localhost").pathname !== MCP_PATH) {
			res.writeHead(404).end();

			return;
		}

		// toNodeHandler answers its own failures with a 500 and calls onerror.
		void handle(req, res);
	});

	return new Promise((resolve) => {
		server.once("error", (error) => {
			const reason = `Can't serve the MCP tools on port ${port}: ${error.message}`;

			logger.warn("mcp_failed", reason, { port, reason: error.message });
			resolve({ ok: false, reason });
		});
		server.listen(port, MCP_HOST, () => {
			const url = `http://${MCP_HOST}:${(server.address() as AddressInfo).port}${MCP_PATH}`;

			logger.info("mcp_started", `Serving the MCP tools at ${url}`, { url });
			resolve({
				ok: true,
				http: {
					url,
					close: async () => {
						await mcp.close();
						server.closeAllConnections();
						await new Promise((done) => server.close(done));
					},
				},
			});
		});
	});
}
