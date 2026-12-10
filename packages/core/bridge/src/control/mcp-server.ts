// Starts and closes the MCP server as the connection switches, and reports
// its state. docs/design/core/bridge-window/control/session.md has the design.

import { type McpConfiguration, mcpConfigurations } from "../mcp/configuration.js";
import type { ToolContext } from "../mcp/context.js";
import { type McpHttp, type McpHttpResult, startMcpHttp } from "../mcp/http.js";

export type McpServerState =
	| { state: "off" }
	| { state: "starting" }
	| { state: "serving"; url: string; configurations: McpConfiguration[] }
	| { state: "failed"; reason: string };

export type StartMcp = (port: number, context: ToolContext) => Promise<McpHttpResult>;

// onChange is called on each change of the state. start and close return
// once their step has run.
export interface McpServer {
	state: () => McpServerState;
	start: () => Promise<void>;
	close: () => Promise<void>;
}

export function mcpServer(port: number, toolContext: ToolContext, onChange: () => void, startMcp: StartMcp = startMcpHttp): McpServer {
	let state: McpServerState = { state: "off" };
	let http: McpHttp | undefined;
	// Each start and close runs after the one before, so a close frees the
	// port before the next start listens on it.
	let steps = Promise.resolve();
	// Counts the calls. A step whose call is no longer the last changes no
	// state, so a quick switch away and back shows only the last call's.
	let calls = 0;

	const setState = (next: McpServerState): void => {
		state = next;
		onChange();
	};

	// A step that throws warns, and the steps after it still run.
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

	// A start whose call was overtaken starts nothing. One overtaken while it
	// listens leaves the server to the close that overtook it.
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
