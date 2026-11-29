// A player's metrics for the tests that write or read them. Its yields and
// empire counts are the same for every player, as the tests only check the
// other fields.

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

export function playerMetrics(player: number, score: number, categories: Record<string, number> = {}): PlayerMetrics {
	return { player, score, categories, yields: YIELDS, empire: EMPIRE };
}
