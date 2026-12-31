// Report: docs/design/evaluation/skill-measure/report.md

import fs from "node:fs";
import path from "node:path";
import type { AgentData } from "./game-data.js";
import { gameSnapshotTurns, type MeasureName, measureGame, type MeasureSnapshot } from "./measures.js";
import { readGame, type GameData, type LogFile } from "./read-game.js";
import { measureReliability, type ModelUse, type Reliability } from "./reliability.js";
import { runModeLabel } from "../model/run-modes.js";
import { measureStateSize, type StateSnapshot, type TokenFit } from "./state-size.js";

// A full game's table stays about 10 rows.
const TABLE_EVERY = 50;

const LARGEST_SECTIONS = 3;

export interface ReportSnapshot extends MeasureSnapshot {
	reliability: Reliability;
	state: StateSnapshot;
}

export interface AgentReport {
	player: number;
	models: string[];
	snapshots: ReportSnapshot[];
	reliability: Reliability;
	tokenFits: TokenFit[];
}

export interface Report {
	game: string;
	checkpoint: string | null;
	logs: LogFile[];
	lastTurn: number | null;
	agents: AgentReport[];
	warnings: string[];
}

export type WriteResult = { ok: true; files: string[]; warnings: string[] } | { ok: false; error: string };

function buildAgentReport(game: GameData, agent: AgentData): AgentReport {
	const { game: whole, windows } = measureReliability(game, agent);
	const stateSize = measureStateSize(game, agent);

	return {
		player: agent.player,
		models: [...new Set(agent.records.flatMap((record) => record.event === "model_call" ? [record.id] : []))],
		// All three come from the same turns.
		snapshots: measureGame(game, agent).map((snapshot) => ({
			...snapshot,
			reliability: windows.get(snapshot.turn) as Reliability,
			state: stateSize.snapshots.get(snapshot.turn) as StateSnapshot,
		})),
		reliability: whole,
		tokenFits: stateSize.fits,
	};
}

function buildReport(game: GameData, logs: LogFile[], checkpoint: string | undefined): Report {
	const folder = path.dirname(logs[0].file);

	return {
		game: path.basename(logs[0].file),
		checkpoint: checkpoint ?? null,
		logs: logs.map((log) => ({ ...log, file: path.relative(folder, log.file) })),
		lastTurn: gameSnapshotTurns(game).at(-1) ?? null,
		agents: game.agents.map((agent) => buildAgentReport(game, agent)),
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

// A summary row is also a column of the table that compares the agents.
const RELIABILITY_ROWS: { heading: string; value: (reliability: Reliability) => string; summary?: true }[] = [
	{ heading: "Turns ended", value: (r) => count(r.turnsEnded) },
	{ heading: "Actions", value: (r) => count(r.actions) },
	{ heading: "Failed actions", value: (r) => count(r.failedActions) },
	{ heading: "Failed action rate", value: (r) => cell(r.failedActionRate, percent), summary: true },
	{ heading: "Forced turns", value: (r) => forcedTurns(r), summary: true },
	{ heading: "Stopped turns", value: (r) => count(r.stoppedTurns) },
	{ heading: "Input tokens per turn", value: (r) => cell(r.inputTokensPerTurn, count), summary: true },
	{ heading: "Output tokens per turn", value: (r) => cell(r.outputTokensPerTurn, count), summary: true },
	{ heading: "Cost per turn", value: (r) => cell(r.costPerTurn, dollars), summary: true },
];

const SUMMARY_COLUMNS: { heading: string; value: (agent: AgentReport) => string }[] = [
	{ heading: "Player", value: ({ player }) => String(player) },
	{ heading: "Last score rank", value: (agent) => lastScoreRank(agent) },
	...RELIABILITY_ROWS.filter(({ summary }) => summary).map(({ heading, value }) => ({ heading, value: ({ reliability }: AgentReport) => value(reliability) })),
];

const MODEL_COLUMNS: { heading: string; value: (use: ModelUse) => string }[] = [
	{ heading: "Model", value: (use) => `${use.provider} ${use.id}` },
	{ heading: "Calls", value: (use) => count(use.calls) },
	{ heading: "Turns", value: (use) => count(use.turns) },
	{ heading: "Input tokens per turn", value: (use) => count(use.inputTokensPerTurn) },
	{ heading: "Output tokens per turn", value: (use) => count(use.outputTokensPerTurn) },
	{ heading: "Cost per turn", value: (use) => cell(use.costPerTurn, dollars) },
];

const FIT_COLUMNS: { heading: string; value: (fit: TokenFit) => string }[] = [
	{ heading: "Model", value: (fit) => `${fit.provider} ${fit.id}` },
	{ heading: "Run mode", value: (fit) => fit.mode === undefined ? "unknown" : runModeLabel(fit.mode) },
	{ heading: "Turn messages", value: (fit) => count(fit.points) },
	{ heading: "Fixed tokens", value: (fit) => cell(fit.fixedTokens, count) },
	{ heading: "Tokens per byte", value: (fit) => cell(fit.tokensPerByte, perByte) },
];

const STATE_COLUMNS: { heading: string; value: (state: StateSnapshot) => string }[] = [
	{ heading: "State bytes", value: (state) => cell(state.bytes, count) },
	{ heading: "State tokens", value: (state) => cell(state.tokens, count) },
	{ heading: "Largest sections, in bytes", value: (state) => largestSections(state) },
];

const LOG_COLUMNS: { heading: string; value: (log: LogFile) => string }[] = [
	{ heading: "File", value: (log) => log.file },
	{ heading: "Started", value: (log) => log.start ?? "missing" },
	{ heading: "Turns", value: (log) => log.firstTurn === null ? "none" : `${String(log.firstTurn)} to ${String(log.lastTurn)}` },
];

// A defeated agent keeps its last rank, so the row names the turn.
function lastScoreRank({ snapshots }: AgentReport): string {
	const ranked = snapshots.findLast(({ measures }) => measures.scoreRank !== null);

	return ranked === undefined ? "missing" : `${String(ranked.measures.scoreRank)} (turn ${String(ranked.turn)})`;
}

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

function columnTable<T>(columns: { heading: string; value: (item: T) => string }[], items: T[]): string[] {
	return table(columns.map(({ heading }) => heading), items.map((item) => columns.map(({ value }) => value(item))));
}

function modelsLine({ models }: AgentReport): string {
	return `- Models: ${models.length === 0 ? "none" : models.join(", ")}`;
}

// Rounded here only, so the JSON keeps every digit.
function agentTables({ snapshots, reliability, tokenFits }: AgentReport, lastTurn: number | null, heading: string): string[] {
	const shown = snapshots.filter(({ turn }) => turn % TABLE_EVERY === 0 || turn === lastTurn);

	return [
		`${heading} Measures`,
		"",
		...table(["Turn", ...MEASURE_COLUMNS.map((column) => column.heading)], shown.map(({ turn, measures }) => [
			String(turn),
			...MEASURE_COLUMNS.map(({ name, format }) => cell(measures[name], format)),
		])),
		"",
		`${heading} Reliability`,
		"",
		...table(["Number", "Whole game"], RELIABILITY_ROWS.map((row) => [row.heading, row.value(reliability)])),
		"",
		`${heading} Models`,
		"",
		...(reliability.models.length === 0 ? ["No model calls."] : columnTable(MODEL_COLUMNS, reliability.models)),
		"",
		`${heading} State size`,
		"",
		...(tokenFits.length === 0 ? ["No turn message was read by a model call."] : columnTable(FIT_COLUMNS, tokenFits)),
		"",
		...table(["Turn", ...STATE_COLUMNS.map((column) => column.heading)], shown.map(({ turn, state }) => [String(turn), ...STATE_COLUMNS.map(({ value }) => value(state))])),
		"",
	];
}

function agentSection(agent: AgentReport, lastTurn: number | null): string[] {
	return [`## Player ${String(agent.player)}`, "", modelsLine(agent), "", ...agentTables(agent, lastTurn, "###")];
}

function reportMarkdown({ game, checkpoint, logs, lastTurn, agents }: Report): string {
	const several = agents.length > 1;

	return [
		`# Evaluation of ${game}`,
		"",
		...(several ? [] : [`- Player: ${String(agents[0].player)}`, modelsLine(agents[0])]),
		`- Last turn: ${lastTurn === null ? "none" : String(lastTurn)}`,
		...(checkpoint === null ? [] : [`- Checkpoint: ${checkpoint}`]),
		"",
		...(several ? ["## Agents", "", ...columnTable(SUMMARY_COLUMNS, agents), "", ...agents.flatMap((agent) => agentSection(agent, lastTurn))] : agentTables(agents[0], lastTurn, "##")),
		"## Log files",
		"",
		...columnTable(LOG_COLUMNS, logs),
		"",
	].join("\n");
}

// A checkpoint that you name gets files of its own.
function reportFilePaths(logFile: string, at: string | undefined): { json: string; markdown: string } {
	const base = logFile.replace(/\.log$/, "") + (at === undefined ? "" : `.${at}`);

	return { json: `${base}.evaluation.json`, markdown: `${base}.evaluation.md` };
}

// A rerun replaces both files, as they come only from the game's files.
export function writeReport(paths: string[], at?: string): WriteResult {
	const result = readGame(paths, at);

	if (!result.ok) {
		return result;
	}

	const report = buildReport(result.game, result.logs, result.checkpoint);
	const { json, markdown } = reportFilePaths(result.logs[0].file, at);

	try {
		fs.writeFileSync(json, `${JSON.stringify(report, null, 2)}\n`);
		fs.writeFileSync(markdown, reportMarkdown(report));
	} catch (error) {
		// fs only throws Errors.
		return { ok: false, error: `Can't write the report: ${(error as Error).message}` };
	}

	return { ok: true, files: [json, markdown], warnings: report.warnings };
}
