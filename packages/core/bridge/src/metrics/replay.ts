// Replay data: docs/design/evaluation/replay-data.md

import fs from "node:fs";
import { z } from "zod";
import type { Logger } from "../log.js";
import { readStash } from "../stash.js";
import type { TunerClient } from "../tuner/client.js";

const TURN_VALUE = z.tuple([z.number(), z.number()]);

export const REPLAY = z.object({
	firstTurn: z.number().describe("The game's first turn, from GameConfiguration.GetStartTurn()."),
	lastTurn: z.number().describe("The turn the game was on when the data was read."),
	dataSets: z.array(z.object({
		name: z.string().describe("The data set's name in the game, such as REPLAYDATASET_CULTURE."),
		label: z.string().describe("The name the Graphs tab of the end screen shows, such as Player Culture."),
		players: z.array(z.object({
			player: z.number(),
			values: z.array(TURN_VALUE).describe(
				"Turn and value pairs, in turn order. A turn the game recorded no value for has no pair, such as the first turn or the current one in some data sets.",
			),
		})).describe("Each major player the game recorded values for, living or not, in ID order."),
	})).describe("Each data set the game recorded values for. One with none, such as wars declared in a peaceful game, is left out."),
});

export type Replay = z.infer<typeof REPLAY>;

function replayFilePath(logFile: string): string {
	return logFile.replace(/\.log$/, "") + ".replay.json";
}

// Each write holds the whole game, so it replaces the last one.
export async function writeReplay(client: TunerClient, logger: Logger): Promise<void> {
	const logFile = logger.filePath;

	if (logFile === undefined) {
		logger.warn("replay_failed", "Wrote no replay data, because there is no log file to put it next to", { reason: "no log file" });

		return;
	}

	const replay = await readStash(client, "SentientSystems_GetReplayData()", REPLAY, "replay data");

	if (!replay.ok) {
		logger.warn("replay_failed", `Wrote no replay data: ${replay.error}`, { reason: replay.error });

		return;
	}

	const file = replayFilePath(logFile);

	try {
		fs.writeFileSync(file, `${JSON.stringify(replay.value)}\n`);
	} catch (error) {
		// fs only throws Errors.
		const reason = (error as Error).message;

		logger.warn("replay_failed", `Can't write the replay file ${file}: ${reason}`, { path: file, reason });
	}
}
