// Tests for control/mcp-server.ts: the server's state as it starts and
// closes, with a fake start that serves no port.

import { expect, test, vi } from "vitest";
import { type McpServerState, type StartMcp, mcpServer } from "../../src/control/mcp-server.js";
import { Logger } from "../../src/log.js";
import type { ToolContext } from "../../src/mcp/context.js";
import { mcpConfigurations } from "../../src/mcp/configuration.js";
import type { McpHttpResult } from "../../src/mcp/http.js";
import type { TunerClient } from "../../src/tuner/client.js";

const URL = "http://127.0.0.1:3000/mcp";
const SERVING: McpServerState = { state: "serving", url: URL, configurations: mcpConfigurations(URL) };

// No test here calls a tool, so the context needs no game.
function toolContext(): ToolContext {
	return { client: {} as TunerClient, player: () => Promise.resolve({ ok: false, error: "No game" }), memory: () => "", logger: new Logger("error") };
}

// A server whose start answers with served, and the states it went through.
function server(served: () => Promise<McpHttpResult>) {
	const close = vi.fn(() => Promise.resolve());
	const startMcp = vi.fn<StartMcp>(() => served());
	const context = toolContext();
	const states: McpServerState[] = [];
	const made = mcpServer(3000, context, () => states.push(made.state()), startMcp);

	return { made, startMcp, close, states, context };
}

const serving = (close: () => Promise<void>): Promise<McpHttpResult> => Promise.resolve({ ok: true, http: { url: URL, close } });

test("starts on the port, then serves at its URL, and a close closes it", async () => {
	const { made, startMcp, close, states } = server(() => serving(close));

	await made.start();
	await made.close();

	expect(startMcp).toHaveBeenCalledWith(3000, expect.anything());
	expect(states).toEqual([{ state: "starting" }, SERVING, { state: "off" }]);
	expect(close).toHaveBeenCalledOnce();
});

test("reports why it can't start", async () => {
	const { made, states } = server(() => Promise.resolve({ ok: false, reason: "Port 3000 is taken" }));

	await made.start();

	expect(states).toEqual([{ state: "starting" }, { state: "failed", reason: "Port 3000 is taken" }]);
});

test("a close while off changes nothing", async () => {
	const { made, states } = server(() => Promise.resolve({ ok: false, reason: "unused" }));

	await made.close();

	expect(states).toEqual([]);
});

test("a switch away and back before the start runs starts once", async () => {
	const { made, startMcp, close, states } = server(() => serving(close));

	void made.start();
	void made.close();
	await made.start();

	expect(startMcp).toHaveBeenCalledOnce();
	expect(states.at(-1)).toEqual(SERVING);
});

test("a close while the server starts closes it once it listens, and keeps it off", async () => {
	let listen: (() => void) | undefined;
	const { made, startMcp, close, states } = server(() => new Promise((done) => {
		listen = () => done({ ok: true, http: { url: URL, close } });
	}));

	const starting = made.start();

	await vi.waitFor(() => expect(startMcp).toHaveBeenCalledOnce());

	const closing = made.close();

	listen?.();
	await Promise.all([starting, closing]);

	expect(close).toHaveBeenCalledOnce();
	expect(states).toEqual([{ state: "starting" }, { state: "off" }]);
});

test("a close that fails warns, and the next start still runs", async () => {
	const close = vi.fn(() => Promise.reject(new Error("socket hang up")));
	const { made, startMcp, states, context } = server(() => serving(close));
	const warn = vi.spyOn(context.logger, "warn");

	await made.start();
	await made.close();
	await made.start();

	expect(warn).toHaveBeenCalledWith("mcp_failed", "The MCP server failed: Error: socket hang up", { reason: "Error: socket hang up" });
	expect(startMcp).toHaveBeenCalledTimes(2);
	expect(states.at(-1)).toEqual(SERVING);
});
