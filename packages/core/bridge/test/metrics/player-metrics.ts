// A player's metrics for the tests that write or read them. Its yields, empire
// counts, era, and victories are the same for every player, as the tests only
// check the other fields.

import type { Metrics } from "../../src/metrics/metrics.js";

type PlayerMetrics = Metrics["players"][number];

export const YIELDS: PlayerMetrics["yields"] = {
	science: 5,
	culture: 3,
	faith: 1,
	gold: { balance: 20, gross: 6, net: 4 },
	production: 7,
	food: 9,
};

export const EMPIRE: PlayerMetrics["empire"] = { military: 120, cities: 3, population: 14, techs: 11, civics: 8 };

export const ERA: PlayerMetrics["era"] = { type: "ERA_CLASSICAL", score: 31, age: "normal", thresholds: { normal: 24, golden: 36 } };

export const VICTORIES: PlayerMetrics["victories"] = {
	science: { progress: 0.1, stages: { done: 1, needed: 4 }, lightYears: { current: 0, needed: 50 } },
	culture: { progress: 0, tourists: { visiting: 40, needed: 56, domestic: 12 } },
	domination: { progress: 0.083, capitals: { captured: 1, needed: 5 }, rivalsHoldingCapital: 4, hasOriginalCapital: true },
	religion: { progress: 0, civs: { converted: 2, needed: 6 } },
	diplomatic: { progress: 0.1, points: { current: 2, needed: 20 } },
};

export function playerMetrics(player: number, score: number, categories: Record<string, number> = {}): PlayerMetrics {
	return { player, score, categories, yields: YIELDS, empire: EMPIRE, era: ERA, victories: VICTORIES };
}
