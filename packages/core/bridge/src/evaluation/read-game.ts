// Reads one game's log files and the metrics file next to each, for the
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

interface LogText {
	file: string;
	text: string;
	start: string;
}

// The time of the file's first record, as an ISO string, so the files sort by
// it. A file with no timed line sorts first, as it holds no records to place.
function startTime(text: string): string {
	for (const line of text.split(/\r?\n/)) {
		try {
			const value: unknown = JSON.parse(line);

			if (typeof value === "object" && value !== null && "time" in value && typeof value.time === "string") {
				return value.time;
			}
		} catch {
			// parseLog warns about the line.
		}
	}

	return "";
}

// Each point of a later file's turn is a whole later write, so it replaces the
// earlier write, as parseMetrics does within one file.
function mergeMetrics(into: MetricsTurns, later: MetricsTurns): void {
	later.forEach((points, turn) => {
		into.set(turn, { ...into.get(turn), ...points });
	});
}

// Adds the metrics file next to the log file to metrics, or warns that it is
// missing. Returns whether it read one.
function readMetrics(logFile: string, metrics: MetricsTurns, warnings: string[]): boolean {
	const metricsFile = metricsFilePath(logFile);

	try {
		const parsed = parseMetrics(fs.readFileSync(metricsFile, "utf8"), metricsFile);

		mergeMetrics(metrics, parsed.value);
		warnings.push(...parsed.warnings);

		return true;
	} catch (error) {
		// fs only throws Errors.
		warnings.push(`Can't read the metrics file ${metricsFile}: ${(error as Error).message}`);

		return false;
	}
}

// A game that spans a restart or a load has a log file for each run. The
// files are joined in the order they started, so a turn replayed in a later
// file comes after the first try, which the measures then replace.
export function readGame(logFiles: string[]): GameResult {
	const logs: LogText[] = [];

	for (const file of logFiles) {
		try {
			const text = fs.readFileSync(file, "utf8");

			logs.push({ file, text, start: startTime(text) });
		} catch (error) {
			// fs only throws Errors.
			return { ok: false, error: `Can't read the log file ${file}: ${(error as Error).message}` };
		}
	}

	logs.sort((a, b) => a.start.localeCompare(b.start));

	const records: GameRecord[] = [];
	const warnings: string[] = [];
	const metrics: MetricsTurns = new Map();
	let metricsRead = false;

	for (const { file, text } of logs) {
		const log = parseLog(text, file);

		records.push(...log.value);
		warnings.push(...log.warnings);
		metricsRead = readMetrics(file, metrics, warnings) || metricsRead;
	}

	const player = agentPlayer(records);

	if (player.value === undefined) {
		return { ok: false, error: `No turn_ended record in ${logFiles.join(", ")}, so there is no agent to measure` };
	}

	if (!metricsRead) {
		warnings.push("The game has no metrics file, so every measure is missing");
	}

	return { ok: true, game: { player: player.value, records, metrics: metricsRead ? metrics : undefined, warnings: [...warnings, ...player.warnings] } };
}
