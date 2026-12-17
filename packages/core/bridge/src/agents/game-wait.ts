// Game wait: docs/design/agents/game-load.md

import { setTimeout as sleep } from "node:timers/promises";
import { CORE_STATE } from "../connect.js";
import type { Logger } from "../log.js";
import { type TunerClient, TunerLuaError } from "../tuner/client.js";

const GAME_WAIT_MS = 2000;

// A missing core state means a load is under way.
async function gameAnswers(client: TunerClient): Promise<boolean> {
	try {
		await client.run(CORE_STATE, "return");

		return true;
	} catch (error) {
		return error instanceof TunerLuaError;
	}
}

export async function waitForGame(client: TunerClient, logger: Logger, playerID: number, signal: AbortSignal | undefined, waitMs = GAME_WAIT_MS): Promise<boolean> {
	if (await gameAnswers(client)) {
		return true;
	}

	logger.info("game_silent", `The game doesn't answer, so player ${playerID}'s turn waits for it`, { player: playerID });

	for (;;) {
		try {
			await sleep(waitMs, undefined, { signal });
		} catch {
			return false;
		}

		if (await gameAnswers(client)) {
			logger.info("game_answers", `The game answers again, so player ${playerID}'s turn goes on`, { player: playerID });

			return true;
		}
	}
}
