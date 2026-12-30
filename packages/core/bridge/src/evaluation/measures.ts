// Strength: docs/design/evaluation/skill-measure/strength.md

import type { MetricsLine } from "../metrics/metrics-file.js";
import { type AgentData, endedTurns, type MetricsTurn } from "./game-data.js";
import type { GameData } from "./read-game.js";

// Snapshots fall on each multiple of this, and on the last turn.
const SNAPSHOT_EVERY = 10;

export interface Measures {
	scoreRank: number | null;
	scoreRatio: number | null;
	scienceRatio: number | null;
	cultureRatio: number | null;
	productionRatio: number | null;
	cities: number | null;
	citiesRatio: number | null;
	population: number | null;
	populationRatio: number | null;
}

export type MeasureName = keyof Measures;

export interface Missing<Name extends string> {
	name: Name;
	reason: string;
}

export interface MeasureSnapshot {
	turn: number;
	measures: Measures;
	missing: Missing<MeasureName>[];
}

type Reference = "highest" | "median";

interface RatioRule {
	name: MeasureName;
	value: (line: MetricsLine) => number;
	reference: Reference;
}

const RATIOS: RatioRule[] = [
	{ name: "scoreRatio", value: (line) => line.score, reference: "highest" },
	{ name: "scienceRatio", value: (line) => line.yields.science, reference: "median" },
	{ name: "cultureRatio", value: (line) => line.yields.culture, reference: "median" },
	{ name: "productionRatio", value: (line) => line.yields.production, reference: "median" },
	{ name: "citiesRatio", value: (line) => line.empire.cities, reference: "median" },
	{ name: "populationRatio", value: (line) => line.empire.population, reference: "median" },
];

// Counts that sit beside their ratios, since they read on their own.
const COUNTS: { name: MeasureName; value: (line: MetricsLine) => number }[] = [
	{ name: "cities", value: (line) => line.empire.cities },
	{ name: "population", value: (line) => line.empire.population },
];

const MEASURE_NAMES: MeasureName[] = ["scoreRank", ...RATIOS.map(({ name }) => name), ...COUNTS.map(({ name }) => name)];

function median(values: number[]): number {
	const sorted = [...values].sort((a, b) => a - b);
	const middle = Math.floor(sorted.length / 2);

	return sorted.length % 2 === 1 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
}

function referenceValue(values: number[], reference: Reference): number {
	return reference === "highest" ? Math.max(...values) : median(values);
}

function snapshotTurns(turns: number[]): number[] {
	if (turns.length === 0) {
		return [];
	}

	const first = Math.min(...turns);
	const last = Math.max(...turns);
	const snapshots: number[] = [];

	for (let turn = Math.ceil(first / SNAPSHOT_EVERY) * SNAPSHOT_EVERY; turn < last; turn += SNAPSHOT_EVERY) {
		snapshots.push(turn);
	}

	return [...snapshots, last];
}

function allMissing(reason: string): Pick<MeasureSnapshot, "measures" | "missing"> {
	const measures = Object.fromEntries(MEASURE_NAMES.map((name) => [name, null])) as unknown as Measures;

	return { measures, missing: MEASURE_NAMES.map((name) => ({ name, reason })) };
}

// Players with the same score share a place.
function scoreRank(agent: MetricsLine, others: MetricsLine[]): number {
	return 1 + others.filter((other) => other.score > agent.score).length;
}

function measureTurn(players: Map<number, MetricsLine> | undefined, agentPlayer: number): Pick<MeasureSnapshot, "measures" | "missing"> {
	const agent = players?.get(agentPlayer);

	if (players === undefined || players.size === 0) {
		return allMissing("no metrics lines");
	}

	if (agent === undefined) {
		return allMissing("no metrics line for the agent");
	}

	const others = [...players.values()].filter((line) => line.player !== agentPlayer);
	const { measures, missing } = allMissing("no other major player is alive");

	for (const { name, value } of COUNTS) {
		measures[name] = value(agent);
	}

	if (others.length === 0) {
		return { measures, missing: missing.filter(({ name }) => !COUNTS.some((count) => count.name === name)) };
	}

	const stillMissing: Missing<MeasureName>[] = [];

	measures.scoreRank = scoreRank(agent, others);

	for (const { name, value, reference } of RATIOS) {
		const compared = referenceValue(others.map(value), reference);

		if (compared === 0) {
			stillMissing.push({ name, reason: `${reference} is 0` });
		} else {
			measures[name] = value(agent) / compared;
		}
	}

	return { measures, missing: stillMissing };
}

// The last snapshot reads the final numbers, the others the turn's start.
function snapshotLines(turn: MetricsTurn | undefined, last: boolean): Map<number, MetricsLine> | undefined {
	return last ? turn?.final ?? turn?.start : turn?.start;
}

// The game's turns, so every agent has the same snapshots.
export function gameSnapshotTurns(game: GameData): number[] {
	const ended = game.agents.flatMap(({ records }) => endedTurns(records));

	return snapshotTurns([...ended, ...(game.metrics?.keys() ?? [])]);
}

// A game with no metrics file still gets snapshots, all missing.
export function measureGame(game: GameData, agent: AgentData): MeasureSnapshot[] {
	const turns = gameSnapshotTurns(game);
	const last = turns.at(-1);

	return turns.map((turn) => ({
		turn,
		...(game.metrics === undefined ? allMissing("no metrics file") : measureTurn(snapshotLines(game.metrics.get(turn), turn === last), agent.player)),
	}));
}
