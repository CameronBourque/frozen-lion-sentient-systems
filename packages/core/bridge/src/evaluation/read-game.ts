// Reading a game: docs/design/evaluation/skill-measure/report.md

import fs from "node:fs";
import path from "node:path";
import { metricsFilePath } from "../metrics/metrics-file.js";
import { branchMetrics, branchRecords, finishedBranch } from "./branch.js";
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

export type GameResult = { ok: true; game: GameData; logs: LogFile[] } | { ok: false; error: string };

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
	const writes: MetricsWritten[] = [];
	let metricsRead = false;

	for (const log of logs) {
		const parsed = parseLog(log.text, log.file);

		log.records = parsed.value;
		records.push(...parsed.value);
		warnings.push(...parsed.warnings);
		metricsRead = readMetrics(log.file, writes, warnings) || metricsRead;
	}

	const branch = finishedBranch(records, writes);
	const agents = gameAgents(records, branchRecords(logs.map((log) => log.records), branch));

	if (agents.length === 0) {
		return { ok: false, error: `No turn_ended record in ${expanded.files.join(", ")}, so there is no agent to measure` };
	}

	if (!metricsRead) {
		warnings.push("The game has no metrics file, so every measure is missing");
	}

	if (branch !== undefined && writes.some(({ turn }) => turn < branch.firstTurn)) {
		warnings.push(`The checkpoint IDs go back only to turn ${branch.firstTurn}, so the turns before it may include some that a load undid`);
	}

	if (branch?.wonOn !== undefined) {
		warnings.push(`The report ends at the win on turn ${branch.wonOn}, and leaves out the turns that were played after it`);
	}

	return { ok: true, game: { agents, metrics: metricsRead ? branchMetrics(writes, branch) : undefined, warnings }, logs: logs.map(logFile) };
}
