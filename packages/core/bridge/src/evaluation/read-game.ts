// Reads one game's log file and the metrics file next to it, for the
// evaluator. docs/design/evaluation/skill-measure.md has the design.

import fs from "node:fs";
import { metricsFilePath } from "../metrics/metrics-file.js";
import { agentPlayer, type GameRecord, type MetricsTurns, parseLog, parseMetrics } from "./game-data.js";

// metrics is undefined when the game has no metrics file, so every measure is
// missing and the reliability numbers still count.
export interface GameData {
	player: number;
	records: GameRecord[];
	metrics?: MetricsTurns;
	warnings: string[];
}

export type GameResult = { ok: true; game: GameData } | { ok: false; error: string };

export function readGame(logFile: string): GameResult {
	let logText: string;

	try {
		logText = fs.readFileSync(logFile, "utf8");
	} catch (error) {
		// fs only throws Errors.
		return { ok: false, error: `Can't read the log file ${logFile}: ${(error as Error).message}` };
	}

	const log = parseLog(logText, logFile);
	const player = agentPlayer(log.value);

	if (player.value === undefined) {
		return { ok: false, error: `The log file ${logFile} has no turn_ended record, so it has no agent to measure` };
	}

	const metricsFile = metricsFilePath(logFile);
	const warnings = [...log.warnings, ...player.warnings];
	let metrics: MetricsTurns | undefined;

	try {
		const parsed = parseMetrics(fs.readFileSync(metricsFile, "utf8"), metricsFile);

		metrics = parsed.value;
		warnings.push(...parsed.warnings);
	} catch (error) {
		warnings.push(`Can't read the metrics file ${metricsFile}, so every measure is missing: ${(error as Error).message}`);
	}

	return { ok: true, game: { player: player.value, records: log.value, metrics, warnings } };
}
