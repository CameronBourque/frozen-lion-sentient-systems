// Tests for metrics/replay.ts, against the fake game and a temporary log
// folder.

import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { Logger } from "../../src/log.js";
import { type Replay, writeReplay } from "../../src/metrics/replay.js";
import type { TunerClient } from "../../src/tuner/client.js";
import { answerStash } from "../mcp/tools.js";
import { type FakeGame, startGame } from "../tuner/fake-game.js";

function replay(lastTurn: number): Replay {
	return {
		firstTurn: 1,
		lastTurn,
		dataSets: [{ name: "REPLAYDATASET_CULTURE", label: "Player Culture", players: [{ player: 0, values: [[1, 0], [2, 3.5]] }] }],
	};
}

describe("writeReplay", () => {
	let game: FakeGame;
	let client: TunerClient;
	let folder: string;
	let logger: Logger;

	beforeEach(async () => {
		({ game, client } = await startGame());
		folder = fs.mkdtempSync(path.join(os.tmpdir(), "replay-"));
		logger = new Logger("error");
	});

	afterEach(() => {
		logger.closeFile();
		fs.rmSync(folder, { recursive: true, force: true, maxRetries: 3 });
	});

	function replayFile(): string {
		return path.join(folder, "game.replay.json");
	}

	test("writes the replay data next to the log file, with the log file's name", async () => {
		logger.openFile(path.join(folder, "game.log"));
		answerStash(game, { "SentientSystems_GetReplayData()": replay(2) });

		await writeReplay(client, logger);

		expect(fs.readFileSync(replayFile(), "utf8")).toBe(`${JSON.stringify(replay(2))}\n`);
	});

	test("replaces the last write, since each one holds the whole game so far", async () => {
		logger.openFile(path.join(folder, "game.log"));
		answerStash(game, { "SentientSystems_GetReplayData()": replay(2) });
		await writeReplay(client, logger);
		answerStash(game, { "SentientSystems_GetReplayData()": replay(3) });

		await writeReplay(client, logger);

		expect(JSON.parse(fs.readFileSync(replayFile(), "utf8"))).toEqual(replay(3));
	});

	test("warns and writes nothing without a log file", async () => {
		const warn = vi.spyOn(logger, "warn");

		await writeReplay(client, logger);

		expect(warn).toHaveBeenCalledWith("replay_failed", "Wrote no replay data, because there is no log file to put it next to", { reason: "no log file" });
		expect(game.commands).toEqual([]);
	});

	test("warns and writes nothing when the replay data can't be read", async () => {
		logger.openFile(path.join(folder, "game.log"));
		game.onCommand = () => ({ luaError: "no summary" });

		const warn = vi.spyOn(logger, "warn");

		await writeReplay(client, logger);

		expect(warn).toHaveBeenCalledWith("replay_failed", "Wrote no replay data: The replay data request failed in the game: no summary", {
			reason: "The replay data request failed in the game: no summary",
		});
		expect(fs.existsSync(replayFile())).toBe(false);
	});

	test("warns when the replay file can't be written", async () => {
		logger.openFile(path.join(folder, "game.log"));
		// A folder in the file's place can't be written to.
		fs.mkdirSync(replayFile());
		answerStash(game, { "SentientSystems_GetReplayData()": replay(2) });

		const warn = vi.spyOn(logger, "warn");

		await writeReplay(client, logger);

		expect(warn).toHaveBeenCalledWith("replay_failed", expect.stringContaining(`Can't write the replay file ${replayFile()}: `), expect.objectContaining({ path: replayFile() }));
	});
});
