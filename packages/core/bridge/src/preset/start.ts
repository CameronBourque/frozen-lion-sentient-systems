// Auto-start: docs/findings/lua/front-end.md#auto-start

import { parseLine, stripState } from "../events.js";
import { explainFailure } from "../game/client.js";
import type { Logger } from "../log.js";
import type { TunerClient } from "../tuner/client.js";
import { MENU_STATE } from "./setup.js";

const START_WAIT_MS = 180_000;

// The mod turns auto-start off at LoadScreenClose, so the next load waits.
const HOST_LUA = [
	"Automation.SetAutoStartEnabled(true)",
	"Network.HostGame(ServerType.SERVER_TYPE_NONE)",
].join("\n");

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
