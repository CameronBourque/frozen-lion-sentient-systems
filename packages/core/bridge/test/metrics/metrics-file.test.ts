// Tests: docs/design/evaluation/metrics-line.md

import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import type { GameClient } from "../../src/game/client.js";
import { Logger } from "../../src/log.js";
import { METRICS_LINE, metricsFilePath, type MetricsWrite, writeFinalMetrics, writeMetrics } from "../../src/metrics/metrics-file.js";
import { answerStash } from "../mcp/tools.js";
import { EMPIRE, ERA, playerMetrics, VICTORIES, YIELDS } from "./player-metrics.js";
import { type FakeGame, startGame } from "../tuner/fake-game.js";

const CHECKPOINT = "6955f1a0-0b1c-8d2e-9f30-a1b2c3d4e5f6";

const METRICS = {
	checkpoint: CHECKPOINT,
	players: [
		playerMetrics(0, 48, { CATEGORY_CIVICS: 3 }),
		playerMetrics(1, 25, { CATEGORY_CIVICS: 0 }),
	],
};

const TIME = new Date("2026-11-28T12:00:00Z");

function start(turn: number): MetricsWrite {
	return { turn, point: "start", time: TIME };
}

describe("metricsFilePath", () => {
	test("shares the log file's name", () => {
		expect(metricsFilePath(path.join("logs", "2026-11-28-154633.log"))).toBe(path.join("logs", "2026-11-28-154633.metrics.jsonl"));
	});
});

describe("writeMetrics", () => {
	let game: FakeGame;
	let client: GameClient;
	let folder: string;
	let logger: Logger;

	beforeEach(async () => {
		({ game, client } = await startGame());
		folder = fs.mkdtempSync(path.join(os.tmpdir(), "metrics-"));
		logger = new Logger("error");
	});

	afterEach(() => {
		logger.closeFile();
		fs.rmSync(folder, { recursive: true, force: true, maxRetries: 3 });
	});

	function metricsFile(): string {
		return path.join(folder, "game.metrics.jsonl");
	}

	test("writes one line for each player, with the turn, the point, the time, and the checkpoint ID first", async () => {
		logger.openFile(path.join(folder, "game.log"));
		answerStash(game, { "SentientSystems_GetMetrics()": METRICS });

		await writeMetrics(client, logger, start(5));

		const same = `"yields":${JSON.stringify(YIELDS)},"empire":${JSON.stringify(EMPIRE)},"era":${JSON.stringify(ERA)},"victories":${JSON.stringify(VICTORIES)}`;

		expect(fs.readFileSync(metricsFile(), "utf8")).toBe(
			`{"turn":5,"point":"start","time":"2026-11-28T12:00:00.000Z","checkpoint":"${CHECKPOINT}","player":0,"score":48,"categories":{"CATEGORY_CIVICS":3},${same}}\n`
				+ `{"turn":5,"point":"start","time":"2026-11-28T12:00:00.000Z","checkpoint":"${CHECKPOINT}","player":1,"score":25,"categories":{"CATEGORY_CIVICS":0},${same}}\n`,
		);
	});

	test("appends each turn's lines next to the log file", async () => {
		logger.openFile(path.join(folder, "game.log"));
		answerStash(game, { "SentientSystems_GetMetrics()": METRICS });

		await writeMetrics(client, logger, start(1));
		await writeMetrics(client, logger, start(2));

		const lines = fs.readFileSync(metricsFile(), "utf8").trimEnd().split("\n").map((line) => JSON.parse(line) as { turn: number });

		expect(lines.map(({ turn }) => turn)).toEqual([1, 1, 2, 2]);
	});

	test("leaves the checkpoint ID out when the game has none", async () => {
		logger.openFile(path.join(folder, "game.log"));
		answerStash(game, { "SentientSystems_GetMetrics()": { players: METRICS.players } });

		await writeMetrics(client, logger, start(1));

		expect(fs.readFileSync(metricsFile(), "utf8")).not.toContain("checkpoint");
	});

	test("warns and writes nothing without a log file", async () => {
		const warn = vi.spyOn(logger, "warn");

		await writeMetrics(client, logger, start(1));

		expect(warn).toHaveBeenCalledWith("metrics_failed", "Wrote no start metrics for turn 1, because there is no log file to put them next to", { turn: 1, reason: "no log file" });
		expect(game.commands).toEqual([]);
	});

	test("warns and writes nothing when the metrics can't be read", async () => {
		logger.openFile(path.join(folder, "game.log"));
		game.onCommand = () => ({ luaError: "no metrics" });

		const warn = vi.spyOn(logger, "warn");

		await writeMetrics(client, logger, start(1));

		expect(warn).toHaveBeenCalledWith("metrics_failed", "Wrote no start metrics for turn 1: The metrics request failed in the game: no metrics", {
			turn: 1,
			reason: "The metrics request failed in the game: no metrics",
		});
		expect(fs.existsSync(metricsFile())).toBe(false);
	});

	test("warns when the metrics file can't be written", async () => {
		logger.openFile(path.join(folder, "game.log"));
		// A folder in the file's place can't be appended to.
		fs.mkdirSync(metricsFile());
		answerStash(game, { "SentientSystems_GetMetrics()": METRICS });

		const warn = vi.spyOn(logger, "warn");

		await writeMetrics(client, logger, start(1));

		expect(warn).toHaveBeenCalledWith("metrics_failed", expect.stringContaining(`Can't write the metrics file ${metricsFile()}: `), expect.objectContaining({ turn: 1, path: metricsFile() }));
	});
	describe("writeFinalMetrics", () => {
		function answerTurn(turn: number | null): void {
			answerStash(game, { "SentientSystems_GetMetrics()": METRICS, "SentientSystems_GetGame()": { turn, player: 0 } });
		}

		test("writes the final lines for the game's current turn", async () => {
			logger.openFile(path.join(folder, "game.log"));
			answerTurn(42);

			await writeFinalMetrics(client, logger, TIME);

			const lines = fs.readFileSync(metricsFile(), "utf8").trimEnd().split("\n").map((line) => JSON.parse(line) as { turn: number; point: string });

			expect(lines.map(({ turn, point }) => [turn, point])).toEqual([[42, "final"], [42, "final"]]);
		});

		test("adds the ending, and whether each player's team won it, to a game a team won", async () => {
			logger.openFile(path.join(folder, "game.log"));
			answerTurn(91);

			await writeFinalMetrics(client, logger, TIME, { victory: "VICTORY_CULTURE", winners: [0] });

			const lines = fs.readFileSync(metricsFile(), "utf8").trimEnd().split("\n").map((line) => METRICS_LINE.parse(JSON.parse(line)));

			expect(lines.map(({ player, ending }) => [player, ending])).toEqual([
				[0, { victory: "VICTORY_CULTURE", won: true }],
				[1, { victory: "VICTORY_CULTURE", won: false }],
			]);
		});

		test("gives the lines of a win the checkpoint ID that the win used", async () => {
			logger.openFile(path.join(folder, "game.log"));
			answerTurn(91);

			await writeFinalMetrics(client, logger, TIME, { victory: "VICTORY_CULTURE", winners: [0], checkpoint: "won" });

			const lines = fs.readFileSync(metricsFile(), "utf8").trimEnd().split("\n").map((line) => METRICS_LINE.parse(JSON.parse(line)));

			expect(lines.map(({ checkpoint }) => checkpoint)).toEqual(["won", "won"]);
		});

		test("leaves the ending out when no team won", async () => {
			logger.openFile(path.join(folder, "game.log"));
			answerTurn(42);

			await writeFinalMetrics(client, logger, TIME);

			expect(fs.readFileSync(metricsFile(), "utf8")).not.toContain("ending");
		});

		test("warns and writes nothing when the turn can't be read", async () => {
			logger.openFile(path.join(folder, "game.log"));
			answerTurn(null);

			const warn = vi.spyOn(logger, "warn");

			await writeFinalMetrics(client, logger, TIME);

			expect(warn).toHaveBeenCalledWith("metrics_failed", "Wrote no final metrics: The core mod's game JSON doesn't match the schema: turn: Invalid input: expected number, received null", {
				reason: "The core mod's game JSON doesn't match the schema: turn: Invalid input: expected number, received null",
			});
			expect(fs.existsSync(metricsFile())).toBe(false);
		});
	});
});
