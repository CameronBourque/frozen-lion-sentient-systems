// Metrics: docs/design/evaluation/metrics-line.md

import { z } from "zod";
import type { GameClient, StashResult } from "../game/client.js";
import { GAME } from "../game/game.js";
import { EMPIRE } from "./empire.js";
import { ERA } from "./era.js";
import { VICTORY_METRICS } from "./victories.js";
import { YIELDS } from "./yields.js";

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
	checkpoint: GAME.shape.checkpoint,
	players: z.array(PLAYER_METRICS).describe("One entry for each living major player, in ID order, whether the agent has met them or not."),
});

export type Metrics = z.infer<typeof METRICS>;

export function readMetrics(client: GameClient): Promise<StashResult<Metrics>> {
	return client.call("SentientSystems_GetMetrics", [], METRICS, "metrics");
}
