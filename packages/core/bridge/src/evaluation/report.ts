// Builds one game's evaluation report, and writes it next to the game's first
// log file as JSON and as Markdown.
// docs/design/evaluation/skill-measure.md has the design.

import fs from "node:fs";
import path from "node:path";
import { gameSnapshotTurns, type MeasureName, measureGame, type MeasureSnapshot, type Measures } from "./measures.js";
import { readGame, type GameData, type LogFile } from "./read-game.js";
import { measureReliability, type ModelUse, type Reliability } from "./reliability.js";
import { runModeLabel } from "../model/providers/provider.js";
import { measureStateSize, type StateSnapshot, type TokenFit } from "./state-size.js";

// The Markdown table of the measures shows each multiple of this, and the
// last turn, so a full game stays about 10 rows.
const TABLE_EVERY = 50;

// The state size table names this many of the largest sections.
const LARGEST_SECTIONS = 3;

export interface ReportSnapshot extends MeasureSnapshot {
	reliability: Reliability;
	state: StateSnapshot;
}

// lastTurn is the last snapshot's turn, and null in a game with no turns. Each
// of logs names its file from the report's folder.
export interface Report {
	game: string;
	logs: LogFile[];
	player: number;
	models: string[];
	lastTurn: number | null;
	snapshots: ReportSnapshot[];
	reliability: Reliability;
	tokenFits: TokenFit[];
	warnings: string[];
}

export type WriteResult = { ok: true; files: string[]; warnings: string[] } | { ok: false; error: string };

function buildReport(game: GameData, logs: LogFile[]): Report {
	const { game: whole, windows } = measureReliability(game);
	const stateSize = measureStateSize(game);
	const models = [...new Set(game.records.flatMap((record) => record.event === "model_call" ? [record.id] : []))];
	const folder = path.dirname(logs[0].file);

	return {
		game: path.basename(logs[0].file),
		logs: logs.map((log) => ({ ...log, file: path.relative(folder, log.file) })),
		player: game.player,
		models,
		lastTurn: gameSnapshotTurns(game).at(-1) ?? null,
		// Each snapshot turn has a window and a state, as all three come from
		// the same turns.
		snapshots: measureGame(game).map((snapshot) => ({
			...snapshot,
			reliability: windows.get(snapshot.turn) as Reliability,
			state: stateSize.snapshots.get(snapshot.turn) as StateSnapshot,
		})),
		reliability: whole,
		tokenFits: stateSize.fits,
		warnings: game.warnings,
	};
}

function cell(value: number | null, format: (value: number) => string): string {
	return value === null ? "missing" : format(value);
}

const ratio = (value: number): string => value.toFixed(2);
const count = (value: number): string => String(Math.round(value));
const percent = (value: number): string => `${(value * 100).toFixed(1)}%`;
const dollars = (value: number): string => `$${value.toFixed(3)}`;
const perByte = (value: number): string => value.toFixed(3);

// The measures table's columns, in order.
const MEASURE_COLUMNS: { heading: string; name: MeasureName; format: (value: number) => string }[] = [
	{ heading: "Score rank", name: "scoreRank", format: count },
	{ heading: "Score ratio", name: "scoreRatio", format: ratio },
	{ heading: "Science ratio", name: "scienceRatio", format: ratio },
	{ heading: "Culture ratio", name: "cultureRatio", format: ratio },
	{ heading: "Production ratio", name: "productionRatio", format: ratio },
	{ heading: "Cities", name: "cities", format: count },
	{ heading: "Cities ratio", name: "citiesRatio", format: ratio },
	{ heading: "Population", name: "population", format: count },
	{ heading: "Population ratio", name: "populationRatio", format: ratio },
];

// The reliability table's rows, in order.
const RELIABILITY_ROWS: { heading: string; value: (reliability: Reliability) => string }[] = [
	{ heading: "Turns ended", value: (r) => count(r.turnsEnded) },
	{ heading: "Actions", value: (r) => count(r.actions) },
	{ heading: "Failed actions", value: (r) => count(r.failedActions) },
	{ heading: "Failed action rate", value: (r) => cell(r.failedActionRate, percent) },
	{ heading: "Forced turns", value: (r) => forcedTurns(r) },
	{ heading: "Stopped turns", value: (r) => count(r.stoppedTurns) },
	{ heading: "Input tokens per turn", value: (r) => cell(r.inputTokensPerTurn, count) },
	{ heading: "Output tokens per turn", value: (r) => cell(r.outputTokensPerTurn, count) },
	{ heading: "Cost per turn", value: (r) => cell(r.costPerTurn, dollars) },
];

// The model table's columns, in order.
const MODEL_COLUMNS: { heading: string; value: (use: ModelUse) => string }[] = [
	{ heading: "Model", value: (use) => `${use.provider} ${use.id}` },
	{ heading: "Calls", value: (use) => count(use.calls) },
	{ heading: "Turns", value: (use) => count(use.turns) },
	{ heading: "Input tokens per turn", value: (use) => count(use.inputTokensPerTurn) },
	{ heading: "Output tokens per turn", value: (use) => count(use.outputTokensPerTurn) },
	{ heading: "Cost per turn", value: (use) => cell(use.costPerTurn, dollars) },
];

// The token fit table's columns, in order.
const FIT_COLUMNS: { heading: string; value: (fit: TokenFit) => string }[] = [
	{ heading: "Model", value: (fit) => `${fit.provider} ${fit.id}` },
	{ heading: "Run mode", value: (fit) => fit.mode === undefined ? "unknown" : runModeLabel(fit.mode) },
	{ heading: "Turn messages", value: (fit) => count(fit.points) },
	{ heading: "Fixed tokens", value: (fit) => cell(fit.fixedTokens, count) },
	{ heading: "Tokens per byte", value: (fit) => cell(fit.tokensPerByte, perByte) },
];

// The state size table's columns, in order.
const STATE_COLUMNS: { heading: string; value: (state: StateSnapshot) => string }[] = [
	{ heading: "State bytes", value: (state) => cell(state.bytes, count) },
	{ heading: "State tokens", value: (state) => cell(state.tokens, count) },
	{ heading: "Largest sections, in bytes", value: (state) => largestSections(state) },
];

// The log files table's columns, in order.
const LOG_COLUMNS: { heading: string; value: (log: LogFile) => string }[] = [
	{ heading: "File", value: (log) => log.file },
	{ heading: "Started", value: (log) => log.start ?? "missing" },
	{ heading: "Turns", value: (log) => log.firstTurn === null ? "none" : `${String(log.firstTurn)} to ${String(log.lastTurn)}` },
];

// The count, then in brackets the count for each limit that was reached.
function forcedTurns({ forcedTurns: total, forcedByLimit }: Reliability): string {
	const limits = Object.entries(forcedByLimit).map(([limit, limitCount]) => `${limit} ${String(limitCount)}`);

	return limits.length === 0 ? count(total) : `${count(total)} (${limits.join(", ")})`;
}

function largestSections({ sections }: StateSnapshot): string {
	const largest = sections.slice(0, LARGEST_SECTIONS).map(({ name, bytes }) => `${name} ${count(bytes)}`);

	return largest.length === 0 ? "missing" : largest.join(", ");
}

function table(headings: string[], rows: string[][]): string[] {
	return [headings, headings.map(() => "---"), ...rows].map((row) => `| ${row.join(" | ")} |`);
}

// The ratios are rounded here only, so the JSON keeps every digit.
function reportMarkdown(report: Report): string {
	const shown = report.snapshots.filter(({ turn }) => turn % TABLE_EVERY === 0 || turn === report.lastTurn);
	const measure = (measures: Measures, name: MeasureName, format: (value: number) => string): string => cell(measures[name], format);
	const models = report.reliability.models;

	return [
		`# Evaluation of ${report.game}`,
		"",
		`- Player: ${String(report.player)}`,
		`- Models: ${report.models.length === 0 ? "none" : report.models.join(", ")}`,
		`- Last turn: ${report.lastTurn === null ? "none" : String(report.lastTurn)}`,
		"",
		"## Measures",
		"",
		...table(["Turn", ...MEASURE_COLUMNS.map(({ heading }) => heading)], shown.map(({ turn, measures }) => [
			String(turn),
			...MEASURE_COLUMNS.map(({ name, format }) => measure(measures, name, format)),
		])),
		"",
		"## Reliability",
		"",
		...table(["Number", "Whole game"], RELIABILITY_ROWS.map(({ heading, value }) => [heading, value(report.reliability)])),
		"",
		"## Models",
		"",
		...(models.length === 0 ? ["No model calls."] : table(MODEL_COLUMNS.map(({ heading }) => heading), models.map((use) => MODEL_COLUMNS.map(({ value }) => value(use))))),
		"",
		"## State size",
		"",
		...(report.tokenFits.length === 0 ? ["No turn message was read by a model call."] : table(FIT_COLUMNS.map(({ heading }) => heading), report.tokenFits.map((fit) => FIT_COLUMNS.map(({ value }) => value(fit))))),
		"",
		...table(["Turn", ...STATE_COLUMNS.map(({ heading }) => heading)], shown.map(({ turn, state }) => [String(turn), ...STATE_COLUMNS.map(({ value }) => value(state))])),
		"",
		"## Log files",
		"",
		...table(LOG_COLUMNS.map(({ heading }) => heading), report.logs.map((log) => LOG_COLUMNS.map(({ value }) => value(log)))),
		"",
	].join("\n");
}

// The report files share the first log file's name.
function reportFilePaths(logFile: string): { json: string; markdown: string } {
	const base = logFile.replace(/\.log$/, "");

	return { json: `${base}.evaluation.json`, markdown: `${base}.evaluation.md` };
}

// Each path is a log file or a folder of them. A rerun replaces both files, as
// they come only from the game's files.
export function writeReport(paths: string[]): WriteResult {
	const result = readGame(paths);

	if (!result.ok) {
		return result;
	}

	const report = buildReport(result.game, result.logs);
	const { json, markdown } = reportFilePaths(result.logs[0].file);

	try {
		fs.writeFileSync(json, `${JSON.stringify(report, null, 2)}\n`);
		fs.writeFileSync(markdown, reportMarkdown(report));
	} catch (error) {
		// fs only throws Errors.
		return { ok: false, error: `Can't write the report: ${(error as Error).message}` };
	}

	return { ok: true, files: [json, markdown], warnings: report.warnings };
}
