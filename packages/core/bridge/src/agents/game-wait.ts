// Game wait: docs/design/agents/game-load.md

import { setTimeout as sleep } from "node:timers/promises";
import type { GameClient } from "../game/client.js";
import type { Logger } from "../log.js";

const GAME_WAIT_MS = 2000;

export async function waitForGame(client: GameClient, logger: Logger, playerID: number, signal: AbortSignal | undefined, waitMs = GAME_WAIT_MS): Promise<boolean> {
	if (await client.answers()) {
		return true;
	}

	logger.info("game_silent", `The game doesn't answer, so player ${playerID}'s turn waits for it`, { player: playerID });

	for (;;) {
		try {
			await sleep(waitMs, undefined, { signal });
		} catch {
			return false;
		}

		if (await client.answers()) {
			logger.info("game_answers", `The game answers again, so player ${playerID}'s turn goes on`, { player: playerID });

			return true;
		}
	}
}
