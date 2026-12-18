// Tool context: docs/design/core/mcp-server/README.md

import type { GameClient } from "../game/client.js";
import type { Logger } from "../log.js";
import type { PlayerSource } from "./player.js";

// Phase 4 can return a restored snapshot.
export type MemorySource = (playerID: number) => string;

export interface ToolContext {
	client: GameClient;
	player: PlayerSource;
	memory: MemorySource;
	logger: Logger;
}
