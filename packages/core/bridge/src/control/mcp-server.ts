// docs/design/core/bridge-window/control/session.md#mcp-server-state

import { claimSeat, clearSeatClaim } from "../connect.js";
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
	start: () => Promise<void>;
	close: () => Promise<void>;
}

export function mcpServer(port: number, toolContext: ToolContext, onChange: (state: McpServerState) => void, startMcp: StartMcp = startMcpHttp): McpServer {
	let state: McpServerState = { state: "off" };
	let http: McpHttp | undefined;
	// Each step runs after the last, so a close frees the port first.
	let steps = Promise.resolve();
	// A step whose call is no longer the last changes no state.
	let calls = 0;
	let isSeatClaimed = false;
	const { client, logger } = toolContext;

	// A close clears the claim, so an action still under way sets none.
	const claimForAction = async (): Promise<void> => {
		if (state.state !== "off") {
			isSeatClaimed = true;
			await claimSeat(client, logger);
		}
	};

	const context: ToolContext = { ...toolContext, claimSeat: claimForAction };

	const setState = (next: McpServerState): void => {
		state = next;
		onChange(next);
	};

	const queue = (step: () => Promise<void>): Promise<void> => {
		steps = steps.then(step).catch((error: unknown) => {
			logger.warn("mcp_failed", `The MCP server failed: ${String(error)}`, { reason: String(error) });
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

			const served = await startMcp(port, context);

			if (served.ok) {
				http = served.http;
			}

			if (call === calls) {
				setState(served.ok ? { state: "serving", url: served.http.url, configurations: mcpConfigurations(served.http.url) } : { state: "failed", reason: served.reason });
			}
		});
	};

	// Sent at once, so a run started next sets its own claim after it.
	const releaseSeat = async (): Promise<void> => {
		if (isSeatClaimed) {
			isSeatClaimed = false;
			await clearSeatClaim(client, logger);
		}
	};

	const close = async (): Promise<void> => {
		calls++;

		if (state.state !== "off") {
			setState({ state: "off" });
		}

		await Promise.all([releaseSeat(), queue(closeHttp)]);
	};

	return { start, close };
}
