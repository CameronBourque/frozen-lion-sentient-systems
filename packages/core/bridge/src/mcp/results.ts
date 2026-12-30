// Tool results: docs/design/core/mcp-server/tools.md

import type { CallToolResult } from "@modelcontextprotocol/server";
import type { GameClient, StashResult } from "../game/client.js";
import type { ActingPlayer, PlayerResult, PlayerSource } from "./player.js";

export type ReadResult = StashResult<unknown> | { ok: false; error: string };

// A request waits for the game while it isn't connected, so check first.
const NOT_CONNECTED = "The bridge isn't connected to the game. Load a game with the tuner on, then try again";

export function textResult(text: string): CallToolResult {
	return { content: [{ type: "text", text }] };
}

export function errorResult(text: string): CallToolResult {
	return { ...textResult(text), isError: true };
}

export function toolResult(result: ReadResult): CallToolResult {
	return result.ok ? textResult(JSON.stringify(result.value)) : errorResult(result.error);
}

// Runs a read if the bridge is connected to the game.
export async function readFromGame(client: GameClient, read: () => Promise<ReadResult>): Promise<CallToolResult> {
	return client.isConnected ? toolResult(await read()) : errorResult(NOT_CONNECTED);
}

export async function findPlayer(client: GameClient, player: PlayerSource): Promise<PlayerResult> {
	return client.isConnected ? await player() : { ok: false, error: NOT_CONNECTED };
}

export async function forPlayer(client: GameClient, player: PlayerSource, run: (player: ActingPlayer) => Promise<CallToolResult>): Promise<CallToolResult> {
	const found = await findPlayer(client, player);

	return found.ok ? run(found) : errorResult(found.error);
}
