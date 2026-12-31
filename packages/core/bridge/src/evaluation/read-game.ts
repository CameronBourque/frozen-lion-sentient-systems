// Reading a game: docs/design/evaluation/skill-measure/report.md

import fs from "node:fs";
import path from "node:path";
import { metricsFilePath } from "../metrics/metrics-file.js";
import { branchMetrics, branchRecords, branchTo, type Checkpoint, gameCheckpoints, lastWin } from "./branch.js";
import { type AgentData, endedTurns, gameAgents, type GameRecord, type MetricsTurns, type MetricsWritten, parseLog, parseMetrics } from "./game-data.js";

// No metrics file leaves every measure missing; reliability still counts.
export interface GameData {
	agents: AgentData[];
	metrics?: MetricsTurns;
	warnings: string[];
}

export interface LogFile {
	file: string;
	start: string | null;
	firstTurn: number | null;
	lastTurn: number | null;
}

// checkpoint is the one that the game was read up to.
export type GameResult = { ok: true; game: GameData; logs: LogFile[]; checkpoint?: string } | { ok: false; error: string };

export type CheckpointsResult = { ok: true; checkpoints: Checkpoint[] } | { ok: false; error: string };

// In place of an ID, the last turn played, whatever was won before it.
const LATEST = "latest";

interface GameFiles {
	logs: LogText[];
	records: GameRecord[];
	writes: MetricsWritten[];
	metricsRead: boolean;
	warnings: string[];
}

interface LogText {
	file: string;
	text: string;
	start: string | null;
	records: GameRecord[];
}

// Name order is the order the bridge started them.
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

function logFile({ file, start, records }: LogText): LogFile {
	const turns = endedTurns(records);

	return { file, start, firstTurn: turns.at(0) ?? null, lastTurn: turns.at(-1) ?? null };
}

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

// Last, so the report isn't named after a file with no records.
function byStart(a: LogText, b: LogText): number {
	if (a.start === null || b.start === null) {
		return Number(a.start === null) - Number(b.start === null);
	}

	return a.start.localeCompare(b.start);
}

function readMetrics(logFile: string, writes: MetricsWritten[], warnings: string[]): boolean {
	const metricsFile = metricsFilePath(logFile);

	try {
		const parsed = parseMetrics(fs.readFileSync(metricsFile, "utf8"), metricsFile);

		writes.push(...parsed.value);
		warnings.push(...parsed.warnings);

		return true;
	} catch (error) {
		// fs only throws Errors.
		warnings.push(`Can't read the metrics file ${metricsFile}: ${(error as Error).message}`);

		return false;
	}
}

function readFiles(paths: string[]): { ok: true; files: GameFiles } | { ok: false; error: string } {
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

	const files: GameFiles = { logs, records: [], writes: [], metricsRead: false, warnings: [] };

	for (const log of logs) {
		const parsed = parseLog(log.text, log.file);

		log.records = parsed.value;
		files.records.push(...parsed.value);
		files.warnings.push(...parsed.warnings);
		files.metricsRead = readMetrics(log.file, files.writes, files.warnings) || files.metricsRead;
	}

	return { ok: true, files };
}

export function listCheckpoints(paths: string[]): CheckpointsResult {
	const read = readFiles(paths);

	return read.ok ? { ok: true, checkpoints: gameCheckpoints(read.files.records, read.files.writes) } : read;
}

// at is a checkpoint ID or LATEST. Without it, the last win, if any.
export function readGame(paths: string[], at?: string): GameResult {
	const read = readFiles(paths);

	if (!read.ok) {
		return read;
	}

	const { logs, records, writes, metricsRead, warnings } = read.files;
	const latest = writes.at(-1);
	const win = at === undefined ? lastWin(writes) : undefined;
	const named = at === LATEST ? undefined : at;
	const checkpoint = named ?? (win ?? latest)?.checkpoint;

	if (named !== undefined && !gameCheckpoints(records, writes).some(({ id }) => id === named)) {
		return { ok: false, error: `The game has no checkpoint ${named} with turns to measure. Run with --list to see the ones it has` };
	}

	// None in a game from before the IDs.
	const branch = checkpoint === undefined ? undefined : branchTo(checkpoint, records, writes);
	const agents = gameAgents(records, branchRecords(logs.map((log) => log.records), branch));

	if (agents.length === 0) {
		return { ok: false, error: `No turn_ended record in ${logs.map(({ file }) => file).join(", ")}, so there is no agent to measure` };
	}

	if (!metricsRead) {
		warnings.push("The game has no metrics file, so every measure is missing");
	}

	if (branch !== undefined && writes.some(({ turn }) => turn < branch.firstTurn)) {
		warnings.push(`The checkpoint IDs go back only to turn ${branch.firstTurn}, so the turns before it may include some that a load undid`);
	}

	if (branch !== undefined && win !== undefined && win !== latest) {
		warnings.push(`The report ends at the win on turn ${win.turn}, and leaves out the turns that were played after it. Run with --at ${LATEST} to end at the last turn played`);
	}

	return { ok: true, game: { agents, metrics: metricsRead ? branchMetrics(writes, branch) : undefined, warnings }, logs: logs.map(logFile), checkpoint };
}
