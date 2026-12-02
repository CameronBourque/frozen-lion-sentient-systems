// Reads one game's log files and the metrics file next to each, for the
// evaluator. docs/design/evaluation/skill-measure.md has the design.

import fs from "node:fs";
import path from "node:path";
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

// A log file the game was read from, with the time of its first record and
// the first and last turn the agent ended in it. Each is null when it has none.
export interface LogFile {
	file: string;
	start: string | null;
	firstTurn: number | null;
	lastTurn: number | null;
}

// logs is in the order the files started.
export type GameResult = { ok: true; game: GameData; logs: LogFile[] } | { ok: false; error: string };

interface LogText {
	file: string;
	text: string;
	start: string | null;
	records: GameRecord[];
}

// A folder stands for the .log files in it, in name order, which is the order
// the bridge started them.
function expandFolders(paths: string[]): { ok: true; files: string[] } | { ok: false; error: string } {
	const files: string[] = [];

	for (const named of paths) {
		if (fs.statSync(named, { throwIfNoEntry: false })?.isDirectory() !== true) {
			files.push(named);
			continue;
		}

		const logs = fs.readdirSync(named).filter((name) => name.endsWith(".log")).sort();

		if (logs.length === 0) {
			return { ok: false, error: `The folder ${named} has no .log files` };
		}

		files.push(...logs.map((name) => path.join(named, name)));
	}

	return { ok: true, files };
}

function logFile({ file, start, records }: LogText, player: number): LogFile {
	const turns = records.flatMap((record) => record.event === "turn_ended" && record.player === player ? [record.turn] : []);

	return { file, start, firstTurn: turns.at(0) ?? null, lastTurn: turns.at(-1) ?? null };
}

// The time of the file's first record, as an ISO string, so the files sort by
// it.
function startTime(text: string): string | null {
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

	return null;
}

// A file with no timed line sorts last, so the report isn't named after a file
// that holds no records.
function byStart(a: LogText, b: LogText): number {
	if (a.start === null || b.start === null) {
		return Number(a.start === null) - Number(b.start === null);
	}

	return a.start.localeCompare(b.start);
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
export function readGame(paths: string[]): GameResult {
	const expanded = expandFolders(paths);

	if (!expanded.ok) {
		return expanded;
	}

	const logs: LogText[] = [];

	for (const file of expanded.files) {
		try {
			const text = fs.readFileSync(file, "utf8");

			logs.push({ file, text, start: startTime(text), records: [] });
		} catch (error) {
			// fs only throws Errors.
			return { ok: false, error: `Can't read the log file ${file}: ${(error as Error).message}` };
		}
	}

	logs.sort(byStart);

	const records: GameRecord[] = [];
	const warnings: string[] = [];
	const metrics: MetricsTurns = new Map();
	let metricsRead = false;

	for (const log of logs) {
		const parsed = parseLog(log.text, log.file);

		log.records = parsed.value;
		records.push(...parsed.value);
		warnings.push(...parsed.warnings);
		metricsRead = readMetrics(log.file, metrics, warnings) || metricsRead;
	}

	const player = agentPlayer(records);

	if (player.value === undefined) {
		return { ok: false, error: `No turn_ended record in ${expanded.files.join(", ")}, so there is no agent to measure` };
	}

	if (!metricsRead) {
		warnings.push("The game has no metrics file, so every measure is missing");
	}

	const agent = player.value;
	const game = { player: agent, records, metrics: metricsRead ? metrics : undefined, warnings: [...warnings, ...player.warnings] };

	return { ok: true, game, logs: logs.map((log) => logFile(log, agent)) };
}
