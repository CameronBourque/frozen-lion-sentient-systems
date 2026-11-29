// Tests for metrics/metrics-file.ts, against the fake game and a temporary
// log folder.

import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { Logger } from "../../src/log.js";
import { metricsFilePath, metricsLines, writeMetrics } from "../../src/metrics/metrics-file.js";
import type { TunerClient } from "../../src/tuner/client.js";
import { answerStash } from "../mcp/tools.js";
import { EMPIRE, ERA, playerMetrics, VICTORIES, YIELDS } from "./player-metrics.js";
import { type FakeGame, startGame } from "../tuner/fake-game.js";

const METRICS = {
	players: [
		playerMetrics(0, 48, { CATEGORY_CIVICS: 3 }),
		playerMetrics(1, 25, { CATEGORY_CIVICS: 0 }),
	],
};

describe("metricsFilePath", () => {
	test("shares the log file's name", () => {
		expect(metricsFilePath(path.join("logs", "2026-11-28-154633.log"))).toBe(path.join("logs", "2026-11-28-154633.metrics.jsonl"));
	});
});

describe("metricsLines", () => {
	test("writes one line for each player, with the turn first", () => {
		expect(metricsLines(5, METRICS)).toBe(
			`{"turn":5,"player":0,"score":48,"categories":{"CATEGORY_CIVICS":3},"yields":${JSON.stringify(YIELDS)},"empire":${JSON.stringify(EMPIRE)},"era":${JSON.stringify(ERA)},"victories":${JSON.stringify(VICTORIES)}}\n`
				+ `{"turn":5,"player":1,"score":25,"categories":{"CATEGORY_CIVICS":0},"yields":${JSON.stringify(YIELDS)},"empire":${JSON.stringify(EMPIRE)},"era":${JSON.stringify(ERA)},"victories":${JSON.stringify(VICTORIES)}}\n`,
		);
	});
});

describe("writeMetrics", () => {
	let game: FakeGame;
	let client: TunerClient;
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

	test("appends each turn's lines next to the log file", async () => {
		logger.openFile(path.join(folder, "game.log"));
		answerStash(game, { "SentientSystems_GetMetrics()": METRICS });

		await writeMetrics(client, logger, 1);
		await writeMetrics(client, logger, 2);

		const lines = fs.readFileSync(metricsFile(), "utf8").trimEnd().split("\n").map((line) => JSON.parse(line) as { turn: number });

		expect(lines.map(({ turn }) => turn)).toEqual([1, 1, 2, 2]);
	});

	test("warns and writes nothing without a log file", async () => {
		const warn = vi.spyOn(logger, "warn");

		await writeMetrics(client, logger, 1);

		expect(warn).toHaveBeenCalledWith("metrics_failed", "Wrote no metrics for turn 1, because there is no log file to put them next to", { turn: 1, reason: "no log file" });
		expect(game.commands).toEqual([]);
	});

	test("warns and writes nothing when the metrics can't be read", async () => {
		logger.openFile(path.join(folder, "game.log"));
		game.onCommand = () => ({ luaError: "no metrics" });

		const warn = vi.spyOn(logger, "warn");

		await writeMetrics(client, logger, 1);

		expect(warn).toHaveBeenCalledWith("metrics_failed", "Wrote no metrics for turn 1: The metrics request failed in the game: no metrics", {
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

		await writeMetrics(client, logger, 1);

		expect(warn).toHaveBeenCalledWith("metrics_failed", expect.stringContaining(`Can't write the metrics file ${metricsFile()}: `), expect.objectContaining({ turn: 1, path: metricsFile() }));
	});
});
