// Builds an agent for player 3, with tools that act on the test's fake game.

import type { Agent } from "../../src/agents/loop.js";
import type { GameClient } from "../../src/game/client.js";
import type { Logger } from "../../src/log.js";
import type { ToolContext } from "../../src/mcp/context.js";
import { connectClient, toolDefinitions } from "../../src/mcp/in-process.js";
import { createServer } from "../../src/mcp/server.js";
import { PLAYER_3 } from "../mcp/tools.js";
import { memoryAt } from "../memory/memory-at.js";

export const SYSTEM = "You play Civilization VI.";

export async function testAgent(client: GameClient, logger: Logger, folder: string): Promise<Agent> {
	const memory = memoryAt(() => folder).forTurns();
	const toolContext: ToolContext = { client, player: PLAYER_3, memory, logger };
	const tools = await connectClient(createServer(toolContext));

	return { playerID: 3, system: SYSTEM, tools, definitions: await toolDefinitions(tools), toolContext, memory };
}
