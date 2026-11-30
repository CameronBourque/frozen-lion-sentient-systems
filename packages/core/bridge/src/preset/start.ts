// Starts the game that setup.ts set up: hosts it with auto-start on, so the
// loading screen needs no click, and waits for the core mod's GAME_READY line.
// docs/findings/lua/front-end.md#auto-start has the calls.

import { parseLine, stripState } from "../events.js";
import { explainFailure } from "../errors.js";
import type { Logger } from "../log.js";
import type { TunerClient } from "../tuner/client.js";
import { MENU_STATE } from "./setup.js";

export const START_WAIT_MS = 180_000;

// The core mod turns auto-start off again in its LoadScreenClose handler, so
// the player's next load waits for its click.
export const HOST_LUA = [
	"Automation.SetAutoStartEnabled(true)",
	"Network.HostGame(ServerType.SERVER_TYPE_NONE)",
].join("\n");

// Resolves with the turn from the first GAME_READY line, or undefined after
// the wait.
function waitForGameReady(client: TunerClient, waitMs: number): Promise<number | undefined> {
	return new Promise((resolve) => {
		const done = (turn: number | undefined) => {
			clearTimeout(timer);
			client.off("output", onOutput);
			resolve(turn);
		};

		const onOutput = (line: string) => {
			const parsed = parseLine(stripState(line));

			if (parsed.result === "event" && parsed.event.type === "game_ready") {
				done(parsed.event.turn);
			}
		};

		const timer = setTimeout(() => done(undefined), waitMs);

		client.on("output", onOutput);
	});
}

// Hosts the game and waits until it starts. Returns false when the host fails
// or the game doesn't start in time.
export async function startPreset(client: TunerClient, logger: Logger, waitMs = START_WAIT_MS): Promise<boolean> {
	// Listens before the host, so a fast load can't print the line first.
	const ready = waitForGameReady(client, waitMs);

	try {
		await client.run(MENU_STATE, HOST_LUA);
	} catch (error) {
		logger.error("preset_failed", explainFailure(error, "game host"));

		return false;
	}

	const turn = await ready;

	if (turn === undefined) {
		logger.error("preset_failed", `The game didn't start within ${waitMs / 1000} s. Check that Sentient Systems Core is on, since its GAME_READY line marks the start`);

		return false;
	}

	logger.info("preset_started", `The game started on turn ${turn}`, { turn });

	return true;
}
