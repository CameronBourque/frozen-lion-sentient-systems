import { describe, expect, test } from "vitest";
import type { GameRecord } from "../../src/evaluation/game-data.js";
import type { MeasureName, Measures, Missing } from "../../src/evaluation/measures.js";
import { measureGame } from "../../src/evaluation/measures.js";
import type { MetricsLine } from "../../src/metrics/metrics-file.js";
import { EMPIRE, playerMetrics, YIELDS } from "../metrics/player-metrics.js";
import { agentGame } from "./game-lines.js";

interface Numbers {
	score: number;
	science?: number;
	culture?: number;
	production?: number;
	cities?: number;
	population?: number;
}

function line(turn: number, player: number, numbers: Numbers): MetricsLine {
	const { score, science = 10, culture = 10, production = 10, cities = 4, population = 20 } = numbers;

	return {
		turn,
		point: "start",
		time: "2026-11-28T12:00:00.000Z",
		...playerMetrics(player, score),
		yields: { ...YIELDS, science, culture, production },
		empire: { ...EMPIRE, cities, population },
	};
}

function players(...lines: MetricsLine[]): Map<number, MetricsLine> {
	return new Map(lines.map((entry) => [entry.player, entry]));
}

function ended(player: number, turn: number): GameRecord {
	return { event: "turn_ended", player, turn };
}

// The snapshot turns of a game whose agent, player 0, ended these turns.
function snapshotTurns(turns: number[]): number[] {
	return measureGame(...agentGame(0, turns.map((turn) => ended(0, turn)))).map(({ turn }) => turn);
}

// The measures of a one-turn game, with these lines at the start of its turn.
function measureTurn(lines: MetricsLine[], agentPlayer: number): { measures: Measures; missing: Missing<MeasureName>[] } {
	const [{ measures, missing }] = measureGame(...agentGame(agentPlayer, [], new Map([[10, { start: players(...lines) }]])));

	return { measures, missing };
}

describe("snapshotTurns", () => {
	test("takes each multiple of 10 and the last turn", () => {
		expect(snapshotTurns([1, 2, 3, 10, 11, 20, 25])).toEqual([10, 20, 25]);
	});

	test("starts from the first multiple of 10 at or after the first turn", () => {
		expect(snapshotTurns([30, 31, 40, 52])).toEqual([30, 40, 50, 52]);
		expect(snapshotTurns([31, 52])).toEqual([40, 50, 52]);
	});

	test("takes a last turn that is a multiple of 10 once", () => {
		expect(snapshotTurns([5, 20])).toEqual([10, 20]);
	});

	test("gives a short game its last turn", () => {
		expect(snapshotTurns([3, 4, 5])).toEqual([5]);
	});

	test("gives no snapshots with no turns", () => {
		expect(snapshotTurns([])).toEqual([]);
	});
});

describe("median", () => {
	// The agent's science is 10, so its ratio is 10 over the others' median.
	function scienceRatio(others: number[]): number | null {
		return measureTurn([line(10, 0, { score: 1, science: 10 }), ...others.map((science, index) => line(10, index + 1, { score: 1, science }))], 0).measures.scienceRatio;
	}

	test("is the middle number of an odd count, in any order", () => {
		expect(scienceRatio([9, 1, 5])).toBe(2);
	});

	test("is the mean of the two middle numbers of an even count", () => {
		expect(scienceRatio([1, 8, 4, 2])).toBe(10 / 3);
	});
});

describe("measureTurn", () => {
	test("compares the agent with the other players, without itself", () => {
		const turn = [
			line(10, 0, { score: 60, science: 12, culture: 6, production: 30, cities: 5, population: 30 }),
			line(10, 1, { score: 80, science: 6, culture: 2, production: 10, cities: 2, population: 10 }),
			line(10, 2, { score: 40, science: 10, culture: 4, production: 20, cities: 4, population: 20 }),
			line(10, 3, { score: 20, science: 2, culture: 3, production: 40, cities: 6, population: 30 }),
		];

		expect(measureTurn(turn, 0)).toEqual({
			measures: {
				scoreRank: 2,
				scoreRatio: 0.75,
				scienceRatio: 2,
				cultureRatio: 2,
				productionRatio: 1.5,
				cities: 5,
				citiesRatio: 1.25,
				population: 30,
				populationRatio: 1.5,
			},
			missing: [],
		});
	});

	test("gives a leading agent a score ratio above 1", () => {
		const turn = [line(10, 0, { score: 90 }), line(10, 1, { score: 60 })];

		expect(measureTurn(turn, 0).measures).toMatchObject({ scoreRank: 1, scoreRatio: 1.5 });
	});

	test("shares a place in score between players with the same score", () => {
		const turn = [line(10, 0, { score: 50 }), line(10, 1, { score: 50 }), line(10, 2, { score: 70 })];

		expect(measureTurn(turn, 0).measures.scoreRank).toBe(2);
		expect(measureTurn(turn, 1).measures.scoreRank).toBe(2);
	});

	test("leaves out a ratio whose median or highest number is 0, and keeps the rest", () => {
		const turn = [
			line(1, 0, { score: 0, culture: 1 }),
			line(1, 1, { score: 0, culture: 0 }),
			line(1, 2, { score: 0, culture: 0 }),
		];
		const { measures, missing } = measureTurn(turn, 0);

		expect(measures).toMatchObject({ scoreRank: 1, scoreRatio: null, cultureRatio: null, scienceRatio: 1 });
		expect(missing).toEqual([
			{ name: "scoreRatio", reason: "highest is 0" },
			{ name: "cultureRatio", reason: "median is 0" },
		]);
	});

	test("keeps only the counts when no other major player is alive", () => {
		const { measures, missing } = measureTurn([line(10, 0, { score: 90, cities: 9, population: 60 })], 0);

		expect(measures).toEqual({
			scoreRank: null,
			scoreRatio: null,
			scienceRatio: null,
			cultureRatio: null,
			productionRatio: null,
			cities: 9,
			citiesRatio: null,
			population: 60,
			populationRatio: null,
		});
		expect(missing.map(({ name }) => name)).toEqual(["scoreRank", "scoreRatio", "scienceRatio", "cultureRatio", "productionRatio", "citiesRatio", "populationRatio"]);
		expect(new Set(missing.map(({ reason }) => reason))).toEqual(new Set(["no other major player is alive"]));
	});

	test("marks every measure missing on a turn with no metrics lines", () => {
		const { measures, missing } = measureTurn([], 0);

		expect(Object.values(measures).every((value) => value === null)).toBe(true);
		expect(missing).toHaveLength(9);
		expect(missing[0]).toEqual({ name: "scoreRank", reason: "no metrics lines" });
	});

	test("marks every measure missing when the agent has no line", () => {
		const { missing } = measureTurn([line(10, 1, { score: 40 })], 0);

		expect(missing).toHaveLength(9);
		expect(missing[0].reason).toBe("no metrics line for the agent");
	});
});

describe("measureGame", () => {
	const RECORDS: GameRecord[] = [ended(0, 9), ended(0, 10), ended(0, 11), ended(0, 12)];

	test("measures each snapshot of the agent's turns, and marks a turn with no lines", () => {
		const metrics = new Map([
			[10, { start: players(line(10, 0, { score: 30 }), line(10, 1, { score: 60 })) }],
			[11, { start: players(line(11, 0, { score: 31 }), line(11, 1, { score: 61 })) }],
		]);
		const snapshots = measureGame(...agentGame(0, RECORDS, metrics));

		expect(snapshots.map(({ turn }) => turn)).toEqual([10, 12]);
		expect(snapshots[0].measures.scoreRatio).toBe(0.5);
		expect(snapshots[1].missing[0]).toEqual({ name: "scoreRank", reason: "no metrics lines" });
	});

	test("reads the last snapshot from the final lines, and the others from the start lines", () => {
		const metrics = new Map([
			[10, { start: players(line(10, 0, { score: 30 }), line(10, 1, { score: 60 })), final: players(line(10, 0, { score: 90 }), line(10, 1, { score: 60 })) }],
			[12, { start: players(line(12, 0, { score: 30 }), line(12, 1, { score: 60 })), final: players(line(12, 0, { score: 120 }), line(12, 1, { score: 60 })) }],
		]);
		const snapshots = measureGame(...agentGame(0, RECORDS, metrics));

		expect(snapshots.map(({ measures }) => measures.scoreRatio)).toEqual([0.5, 2]);
	});

	test("reads the last snapshot from the start lines when there are no final lines", () => {
		const metrics = new Map([[12, { start: players(line(12, 0, { score: 30 }), line(12, 1, { score: 60 })) }]]);

		expect(measureGame(...agentGame(0, RECORDS, metrics)).at(-1)?.measures.scoreRatio).toBe(0.5);
	});

	test("ends at a turn with metrics lines that the agent never ended", () => {
		const metrics = new Map([[13, { start: players(line(13, 0, { score: 30 }), line(13, 1, { score: 60 })) }]]);
		const snapshots = measureGame(...agentGame(0, RECORDS, metrics));

		expect(snapshots.map(({ turn }) => turn)).toEqual([10, 13]);
		expect(snapshots[1].measures.scoreRatio).toBe(0.5);
	});

	test("marks every measure missing in a game with no metrics file", () => {
		const snapshots = measureGame(...agentGame(0, RECORDS));

		expect(snapshots.map(({ turn }) => turn)).toEqual([10, 12]);
		expect(snapshots.every(({ missing }) => missing.length === 9 && missing.every(({ reason }) => reason === "no metrics file"))).toBe(true);
	});

	test("gives each agent the game's snapshots, and compares it with the other agent", () => {
		const metrics = new Map([
			[10, { start: players(line(10, 0, { score: 30 }), line(10, 1, { score: 60 })) }],
			[20, { start: players(line(20, 1, { score: 90 })) }],
		]);
		// Player 0 is defeated after turn 12.
		const agents = [{ player: 0, records: RECORDS }, { player: 1, records: [ended(1, 10), ended(1, 20)] }];
		const [first, second] = agents.map((agent) => measureGame({ agents, metrics, warnings: [] }, agent));

		expect(first.map(({ turn, measures }) => [turn, measures.scoreRank])).toEqual([[10, 2], [20, null]]);
		expect(second.map(({ turn, measures }) => [turn, measures.scoreRank])).toEqual([[10, 1], [20, null]]);
		expect(first[1].missing[0].reason).toBe("no metrics line for the agent");
	});
});
