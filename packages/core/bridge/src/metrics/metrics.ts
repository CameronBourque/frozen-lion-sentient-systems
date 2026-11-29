// Reads the metrics of every major player, met or not, through the stash in
// stash.ts. docs/design/evaluation/metrics-line.md says what they are for.

import { z } from "zod";
import { readStash, type StashResult } from "../stash.js";
import type { TunerClient } from "../tuner/client.js";
import { EMPIRE } from "./empire.js";
import { ERA } from "./era.js";
import { VICTORY_METRICS } from "./victories.js";
import { YIELDS } from "./yields.js";

// A metrics line in the metrics file is one of these, with its turn.
export const PLAYER_METRICS = z.object({
	player: z.number(),
	score: z.number().describe("As the Score tab shows it."),
	categories: z.record(z.string(), z.number()).describe(
		"The points in each category that adds to the score, by its type, such as CATEGORY_CIVICS, as the tab's details show them.",
	),
	yields: YIELDS,
	empire: EMPIRE,
	era: ERA,
	victories: VICTORY_METRICS,
});

export const METRICS = z.object({
	players: z.array(PLAYER_METRICS).describe("One entry for each living major player, in ID order, whether the agent has met them or not."),
});

export type Metrics = z.infer<typeof METRICS>;

export function readMetrics(client: TunerClient): Promise<StashResult<Metrics>> {
	return readStash(client, "SentientSystems_GetMetrics()", METRICS, "metrics");
}
