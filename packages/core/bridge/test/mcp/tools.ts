// Test helpers for the MCP tools: docs/design/core/mcp-server/tools.md

import os from "node:os";
import path from "node:path";
import type { Client } from "@modelcontextprotocol/client";
import type { GameClient } from "../../src/game/client.js";
import { Logger } from "../../src/log.js";
import type { MemorySource } from "../../src/mcp/context.js";
import { type ToolOutput, callTool as callServerTool, connectClient } from "../../src/mcp/in-process.js";
import type { PlayerSource } from "../../src/mcp/player.js";
import { createServer } from "../../src/mcp/server.js";
import type { FakeGame } from "../tuner/fake-game.js";

export const PLAYER_3: PlayerSource = () => Promise.resolve({ ok: true, playerID: 3 });

// What every tool answers while the bridge isn't connected to the game.
export const NOT_CONNECTED = { text: "The bridge isn't connected to the game. Load a game with the tuner on, then try again", isError: true };

// Logs only errors, so the decision lines of the tests don't print.
export const QUIET = new Logger("error");

// A memory folder no test writes to. Tests of the memory tools pass their own.
const NO_MEMORY: MemorySource = () => path.join(os.tmpdir(), "no-memory");

// Connects an in-process client to a server for the player.
export function connectTools(tuner: GameClient, player = PLAYER_3, logger = QUIET, memory = NO_MEMORY): Promise<Client> {
	return connectClient(createServer({ client: tuner, player, memory, logger }));
}

const SET_CHECKPOINT = /^SentientSystems_SetCheckpoint\("(.*)"\)$/;

// Any checkpoint ID is written. Other Lua prints nothing.
export function answerStash(game: FakeGame, values: Record<string, unknown>): void {
	let next: unknown;

	game.onCommand = (_stateIndex, lua) => {
		const call = /^SentientSystems_Stash\((.*)\)$/s.exec(lua)?.[1];
		const checkpoint = SET_CHECKPOINT.exec(call ?? "")?.[1];

		if (call !== undefined && call in values) {
			next = values[call];

			return { output: ["1"] };
		}

		if (checkpoint !== undefined) {
			next = { checkpoint };

			return { output: ["1"] };
		}

		return lua === "SentientSystems_PrintPiece(1)" ? { output: [JSON.stringify(next)] } : {};
	};
}

// The tool's text, and whether it is an error.
export function callTool(mcp: Client, name: string, args: Record<string, unknown> = {}): Promise<ToolOutput> {
	return callServerTool(mcp, name, args);
}
