// Appends the metrics lines at the start of each agent turn, and once more
// when the bridge stops, to a file next to the game's log file.
// docs/design/evaluation/metrics-line.md has the design.

import fs from "node:fs";
import { z } from "zod";
import type { Logger } from "../log.js";
import { logEvent } from "../log-events.js";
import { readGameNumber } from "../mcp/game-number.js";
import type { TunerClient } from "../tuner/client.js";
import { type Metrics, PLAYER_METRICS, readMetrics } from "./metrics.js";

// When in the turn the lines were written.
const METRICS_POINT = z.enum(["start", "final"]);

export type MetricsPoint = z.infer<typeof METRICS_POINT>;

// How the game ended, from the core mod's GAME_OVER line.
export interface GameEnding {
	victory: string;
	winners: number[];
}

// One line of the metrics file, which the evaluator reads back.
export const METRICS_LINE = z.object({
	turn: z.number(),
	point: METRICS_POINT.describe("start at the start of the agent's turn, and final when the bridge stops."),
	time: z.string().describe("When the lines were written, in ISO 8601 form. Every line of one write has the same time."),
	...PLAYER_METRICS.shape,
	ending: z.object({
		victory: z.string().describe("The victory's type, from the game's Victories table, such as VICTORY_CULTURE."),
		won: z.boolean().describe("Whether this player's team won it."),
	}).optional().describe("On the final lines of a game that a team won. Left out when the bridge stopped for another reason."),
});

export type MetricsLine = z.infer<typeof METRICS_LINE>;

export interface MetricsWrite {
	turn: number;
	point: MetricsPoint;
	time: Date;
	ending?: GameEnding;
}

// The metrics file shares the log file's name, so a game's two files pair up.
export function metricsFilePath(logFile: string): string {
	return logFile.replace(/\.log$/, "") + ".metrics.jsonl";
}

// One JSON line for each player. Phase 2 has no checkpoint IDs, so a line
// carries the turn only.
function metricsLines({ turn, point, time, ending }: MetricsWrite, metrics: Metrics): string {
	return metrics.players.map((player) => {
		const line: MetricsLine = { turn, point, time: time.toISOString(), ...player, ...endingField(ending, player.player) };

		return `${JSON.stringify(line)}\n`;
	}).join("");
}

function endingField(ending: GameEnding | undefined, player: number): Pick<MetricsLine, "ending"> {
	return ending === undefined ? {} : { ending: { victory: ending.victory, won: ending.winners.includes(player) } };
}

// Warns and writes nothing when there is no log file, or when the metrics
// can't be read or written, so the turns go on.
export async function writeMetrics(client: TunerClient, logger: Logger, write: MetricsWrite): Promise<void> {
	const { turn, point } = write;
	const logFile = logger.filePath;

	if (logFile === undefined) {
		logEvent(logger, "metrics_failed", `Wrote no ${point} metrics for turn ${turn}, because there is no log file to put them next to`, { turn, reason: "no log file" });

		return;
	}

	const metrics = await readMetrics(client);

	if (!metrics.ok) {
		logEvent(logger, "metrics_failed", `Wrote no ${point} metrics for turn ${turn}: ${metrics.error}`, { turn, reason: metrics.error });

		return;
	}

	const file = metricsFilePath(logFile);

	try {
		fs.appendFileSync(file, metricsLines(write, metrics.value));
	} catch (error) {
		// fs only throws Errors.
		const reason = (error as Error).message;

		logEvent(logger, "metrics_failed", `Can't write the metrics file ${file}: ${reason}`, { turn, path: file, reason });
	}
}

// The game may have moved past the agent's last turn, so the turn comes from
// the game. ending is there when a team won the game.
export async function writeFinalMetrics(client: TunerClient, logger: Logger, time: Date, ending?: GameEnding): Promise<void> {
	const turn = await readGameNumber(client, "Game.GetCurrentGameTurn()", "turn");

	if (!turn.ok) {
		logEvent(logger, "metrics_failed", `Wrote no final metrics: ${turn.error}`, { reason: turn.error });

		return;
	}

	await writeMetrics(client, logger, { turn: turn.value, point: "final", time, ending });
}
