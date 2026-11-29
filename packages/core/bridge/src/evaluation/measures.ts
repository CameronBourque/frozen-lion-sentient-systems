// Computes the skill measures at each snapshot turn of a game, from its
// metrics lines. docs/design/evaluation/skill-measure.md has the design.

import type { MetricsLine } from "../metrics/metrics-file.js";
import type { MetricsTurn } from "./game-data.js";
import type { GameData } from "./read-game.js";

// The snapshots fall on each game turn that is a multiple of this, and on
// the last turn.
export const SNAPSHOT_EVERY = 10;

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

// What the agent's number is compared with: the highest of the reference
// players' numbers, or their median.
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

// The counts that sit beside their ratios, because they read on their own.
const COUNTS: { name: MeasureName; value: (line: MetricsLine) => number }[] = [
	{ name: "cities", value: (line) => line.empire.cities },
	{ name: "population", value: (line) => line.empire.population },
];

const MEASURE_NAMES: MeasureName[] = ["scoreRank", ...RATIOS.map(({ name }) => name), ...COUNTS.map(({ name }) => name)];

export function median(values: number[]): number {
	const sorted = [...values].sort((a, b) => a - b);
	const middle = Math.floor(sorted.length / 2);

	return sorted.length % 2 === 1 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
}

function referenceValue(values: number[], reference: Reference): number {
	return reference === "highest" ? Math.max(...values) : median(values);
}

// Each multiple of SNAPSHOT_EVERY from the first turn to the last, and the
// last turn, in order.
export function snapshotTurns(turns: number[]): number[] {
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

// The agent's place in score, with 1 the highest. Players with the same
// score share a place.
function scoreRank(agent: MetricsLine, others: MetricsLine[]): number {
	return 1 + others.filter((other) => other.score > agent.score).length;
}

// players is the snapshot's metrics line for each living major player, and
// undefined when the turn has none.
export function measureTurn(players: Map<number, MetricsLine> | undefined, agentPlayer: number): Pick<MeasureSnapshot, "measures" | "missing"> {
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

// The last snapshot reads the numbers after the agent played, when the bridge
// wrote them as it stopped, and the others the start of their turn.
function snapshotLines(turn: MetricsTurn | undefined, last: boolean): Map<number, MetricsLine> | undefined {
	return last ? turn?.final ?? turn?.start : turn?.start;
}

// The turns of the game are the ones with metrics lines and the ones the
// agent ended, so a turn that stopped before its end still counts.
export function gameSnapshotTurns(game: GameData): number[] {
	const ended = game.records.flatMap((record) => record.event === "turn_ended" && record.player === game.player ? [record.turn] : []);

	return snapshotTurns([...ended, ...(game.metrics?.keys() ?? [])]);
}

// A game with no metrics file still gets its snapshots, with every measure
// missing.
export function measureGame(game: GameData): MeasureSnapshot[] {
	const turns = gameSnapshotTurns(game);
	const last = turns.at(-1);

	return turns.map((turn) => ({
		turn,
		...(game.metrics === undefined ? allMissing("no metrics file") : measureTurn(snapshotLines(game.metrics.get(turn), turn === last), game.player)),
	}));
}
