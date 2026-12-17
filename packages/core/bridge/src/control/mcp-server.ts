// docs/design/core/bridge-window/control/session.md#mcp-server-state

import { type McpConfiguration, mcpConfigurations } from "../mcp/configuration.js";
import type { ToolContext } from "../mcp/context.js";
import { type McpHttp, type McpHttpResult, startMcpHttp } from "../mcp/http.js";

export type McpServerState =
	| { state: "off" }
	| { state: "starting" }
	| { state: "serving"; url: string; configurations: McpConfiguration[] }
	| { state: "failed"; reason: string };

export type StartMcp = (port: number, context: ToolContext) => Promise<McpHttpResult>;

export interface McpServer {
	state: () => McpServerState;
	start: () => Promise<void>;
	close: () => Promise<void>;
}

export function mcpServer(port: number, toolContext: ToolContext, onChange: () => void, startMcp: StartMcp = startMcpHttp): McpServer {
	let state: McpServerState = { state: "off" };
	let http: McpHttp | undefined;
	// Each step runs after the last, so a close frees the port first.
	let steps = Promise.resolve();
	// A step whose call is no longer the last changes no state.
	let calls = 0;

	const setState = (next: McpServerState): void => {
		state = next;
		onChange();
	};

	const queue = (step: () => Promise<void>): Promise<void> => {
		steps = steps.then(step).catch((error: unknown) => {
			toolContext.logger.warn("mcp_failed", `The MCP server failed: ${String(error)}`, { reason: String(error) });
		});

		return steps;
	};

	const closeHttp = async (): Promise<void> => {
		await http?.close();
		http = undefined;
	};

	const start = (): Promise<void> => {
		const call = ++calls;

		setState({ state: "starting" });

		return queue(async () => {
			if (call !== calls) {
				return;
			}

			const served = await startMcp(port, toolContext);

			if (served.ok) {
				http = served.http;
			}

			if (call === calls) {
				setState(served.ok ? { state: "serving", url: served.http.url, configurations: mcpConfigurations(served.http.url) } : { state: "failed", reason: served.reason });
			}
		});
	};

	const close = (): Promise<void> => {
		calls++;

		if (state.state !== "off") {
			setState({ state: "off" });
		}

		return queue(closeHttp);
	};

	return { state: () => state, start, close };
}
