// Game setup calls: docs/findings/lua/front-end.md#game-setup

import { once } from "node:events";
import { setTimeout as sleep } from "node:timers/promises";
import { explainFailure, type GameClient } from "../game/client.js";
import type { Logger } from "../log.js";
import type { Preset } from "../presets.js";

const MENU_WAIT_MS = 120_000;

const CONNECT_WAIT_MS = 30_000;

const POLL_MS = 1000;

// A request waits for the handshake forever, so a script would hang.
export async function connectToGame(client: GameClient, logger: Logger, waitMs = CONNECT_WAIT_MS): Promise<boolean> {
	const connected = once(client, "connected", { signal: AbortSignal.timeout(waitMs) });

	client.connect();

	try {
		await connected;

		return true;
	} catch {
		logger.error("preset_failed", `The game didn't answer within ${waitMs / 1000} s. Start the game with its tuner on, then run the preset again`);

		return false;
	}
}

async function waitForMenu(client: GameClient, waitMs: number, pollMs: number): Promise<boolean> {
	const deadline = Date.now() + waitMs;

	for (;;) {
		if (await client.menu.isUp()) {
			return true;
		}

		if (Date.now() >= deadline) {
			return false;
		}

		await sleep(pollMs);
	}
}

export async function setUpGame(client: GameClient, logger: Logger, preset: Preset, waitMs = MENU_WAIT_MS, pollMs = POLL_MS): Promise<boolean> {
	if (!await waitForMenu(client, waitMs, pollMs)) {
		logger.error("preset_failed", `The main menu didn't come up within ${waitMs / 1000} s`);

		return false;
	}

	try {
		// Without the core mod the game has no agent for the bridge to play.
		if (!await client.menu.coreModOn()) {
			logger.warn("core_mod_off", "Sentient Systems Core is off in Additional Content, so the game will have no agent. Turn it on, then run the preset again");
		}

		if (preset.autosave) {
			await client.menu.setAutosave(preset.autosave);
			logger.info("autosave_set", `Set autosaves to every ${preset.autosave.frequency} turns, keeping ${preset.autosave.keepCount}`, { ...preset.autosave });
		}

		const mismatches = await client.menu.setUp(preset);

		mismatches.forEach(({ id, written, read }) => logger.warn("preset_mismatch", `The game changed ${id} from ${written} to ${read} in the setup`, { id, written, read }));
		logger.info("preset_set_up", `Set up the game with ${mismatches.length} values changed`, { mismatches: mismatches.length });

		return true;
	} catch (error) {
		logger.error("preset_failed", explainFailure(error, "game setup"));

		return false;
	}
}
