// Tool results: docs/design/core/mcp-server/tools.md

import type { CallToolResult } from "@modelcontextprotocol/server";
import type { StashResult } from "../stash.js";
import type { TunerClient } from "../tuner/client.js";
import type { PlayerSource } from "./player.js";

type ReadResult = StashResult<unknown> | { ok: false; error: string };

// A request waits for the game while it isn't connected, so check first.
const NOT_CONNECTED = "The bridge isn't connected to the game. Load a game with the tuner on, then try again";

export function textResult(text: string): CallToolResult {
	return { content: [{ type: "text", text }] };
}

export function errorResult(text: string): CallToolResult {
	return { ...textResult(text), isError: true };
}

function toolResult(result: ReadResult): CallToolResult {
	return result.ok ? textResult(JSON.stringify(result.value)) : errorResult(result.error);
}

// Runs a read if the bridge is connected to the game.
export async function readFromGame(client: TunerClient, read: () => Promise<ReadResult>): Promise<CallToolResult> {
	return client.isConnected ? toolResult(await read()) : errorResult(NOT_CONNECTED);
}

export async function forPlayer(client: TunerClient, player: PlayerSource, run: (playerID: number) => Promise<CallToolResult>): Promise<CallToolResult> {
	if (!client.isConnected) {
		return errorResult(NOT_CONNECTED);
	}

	const found = await player();

	return found.ok ? run(found.playerID) : errorResult(found.error);
}

// Runs a read for the server's player.
export function readForPlayer(client: TunerClient, player: PlayerSource, read: (playerID: number) => Promise<ReadResult>): Promise<CallToolResult> {
	return forPlayer(client, player, async (playerID) => toolResult(await read(playerID)));
}
