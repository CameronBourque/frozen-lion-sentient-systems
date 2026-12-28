// Tests: docs/design/core/bridge-window/control/session.md#mcp-server-state

import { describe, expect, test, vi } from "vitest";
import { type McpServerState, type StartMcp, mcpServer } from "../../src/control/mcp-server.js";
import type { GameClient } from "../../src/game/client.js";
import type { ToolContext } from "../../src/mcp/context.js";
import type { McpHttpResult } from "../../src/mcp/http.js";
import { type FakeGame, startGame } from "../tuner/fake-game.js";
import { MCP_URL, SERVING, toolContext } from "./fake-mcp.js";

// A server whose start answers with served, and the states it went through.
function server(served: () => Promise<McpHttpResult>) {
	const close = vi.fn(() => Promise.resolve());
	const startMcp = vi.fn<StartMcp>(() => served());
	const context = toolContext();
	const states: McpServerState[] = [];
	const made = mcpServer(3000, context, (state) => states.push(state), startMcp);

	return { made, startMcp, close, states, context };
}

const serving = (close: () => Promise<void>): Promise<McpHttpResult> => Promise.resolve({ ok: true, http: { url: MCP_URL, close } });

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
		listen = () => done({ ok: true, http: { url: MCP_URL, close } });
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

describe("seat claim", () => {
	const CLAIM = "SentientSystems_SetSeatClaim(true)";
	const CLEAR = "SentientSystems_SetSeatClaim(false)";

	// A served server over the fake game, and the context its tools get.
	async function served() {
		const { game, client } = await startGame();
		const close = vi.fn(() => Promise.resolve());
		const context = { ...toolContext(), client };
		let tools: ToolContext | undefined;
		const made = mcpServer(3000, context, () => undefined, (_port, given) => {
			tools = given;

			return serving(close);
		});

		await made.start();

		return { game, client, made, close, logger: context.logger, claim: async () => tools?.claimSeat?.() };
	}

	const sent = (game: FakeGame): string[] => game.commands.map(({ lua }) => lua);

	test("an action sets it each time, since a load clears it, and the close clears it once", async () => {
		const { game, made, claim } = await served();

		await claim();
		await claim();
		await made.close();
		await made.close();

		expect(sent(game)).toEqual([CLAIM, CLAIM, CLEAR]);
	});

	test("a close with no action before it sends nothing", async () => {
		const { game, made } = await served();

		await made.close();

		expect(sent(game)).toEqual([]);
	});

	test("an action still under way at the close sets no claim", async () => {
		const { game, made, claim } = await served();

		await claim();

		const closing = made.close();

		await claim();
		await closing;

		expect(sent(game)).toEqual([CLAIM, CLEAR]);
	});

	// A run started right after the switch would lose its claim otherwise.
	test("the close clears it before a run started next can set its own", async () => {
		const { game, client, made, claim } = await served();

		await claim();

		const closing = made.close();

		await client.lines("SentientSystems_SetSeatClaim", [true]);
		await closing;

		expect(sent(game)).toEqual([CLAIM, CLEAR, CLAIM]);
	});

	test("a claim that fails warns, and the action goes on", async () => {
		const { game, claim, logger } = await served();
		const warn = vi.spyOn(logger, "warn");

		game.onCommand = () => ({ luaError: "boom" });
		await claim();

		expect(warn).toHaveBeenCalledWith("seat_claim_failed", "The seat claim failed in the game: boom");
	});

	test("a close with no connection to the game sends nothing", async () => {
		const context = { ...toolContext(), client: { isConnected: false, lines: vi.fn(() => Promise.resolve([])) } as unknown as GameClient };
		let tools: ToolContext | undefined;
		const made = mcpServer(3000, context, () => undefined, (_port, given) => {
			tools = given;

			return serving(() => Promise.resolve());
		});

		await made.start();
		await tools?.claimSeat?.();
		await made.close();

		expect(context.client.lines).toHaveBeenCalledExactlyOnceWith("SentientSystems_SetSeatClaim", [true]);
	});
});
