// Metrics file: docs/design/evaluation/metrics-line.md

import fs from "node:fs";
import { z } from "zod";
import type { GameClient } from "../game/client.js";
import { readGame } from "../game/game.js";
import type { Logger } from "../log.js";
import { logEvent } from "../log-events.js";
import { METRICS, type Metrics, PLAYER_METRICS, readMetrics } from "./metrics.js";

const METRICS_POINT = z.enum(["start", "final"]);

export type MetricsPoint = z.infer<typeof METRICS_POINT>;

export interface GameEnding {
	victory: string;
	winners: number[];
	// The game has a new one by the time the bridge writes the lines.
	checkpoint?: string;
}

export const METRICS_LINE = z.object({
	turn: z.number(),
	point: METRICS_POINT.describe("start when the first agent starts the game turn, and final when the bridge stops."),
	time: z.string().describe("When the lines were written, in ISO 8601 form. Every line of one write has the same time."),
	checkpoint: METRICS.shape.checkpoint.describe("The checkpoint ID that the game's next save takes. On the final lines after a win, the win's own. Left out when the game has none, and in files from before the IDs."),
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

// Shares the log file's name, so a game's two files pair up.
export function metricsFilePath(logFile: string): string {
	return logFile.replace(/\.log$/, "") + ".metrics.jsonl";
}

function metricsLines({ turn, point, time, ending }: MetricsWrite, metrics: Metrics): string {
	const { players } = metrics;
	const checkpoint = ending?.checkpoint ?? metrics.checkpoint;

	return players.map((player) => {
		const line: MetricsLine = { turn, point, time: time.toISOString(), checkpoint, ...player, ...endingField(ending, player.player) };

		return `${JSON.stringify(line)}\n`;
	}).join("");
}

function endingField(ending: GameEnding | undefined, player: number): Pick<MetricsLine, "ending"> {
	return ending === undefined ? {} : { ending: { victory: ending.victory, won: ending.winners.includes(player) } };
}

// Warns and writes nothing on a failure, so the turns go on.
export async function writeMetrics(client: GameClient, logger: Logger, write: MetricsWrite): Promise<void> {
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

// The game may have moved past the agent's last turn.
export async function writeFinalMetrics(client: GameClient, logger: Logger, time: Date, ending?: GameEnding): Promise<void> {
	const game = await readGame(client);

	if (!game.ok) {
		logEvent(logger, "metrics_failed", `Wrote no final metrics: ${game.error}`, { reason: game.error });

		return;
	}

	await writeMetrics(client, logger, { turn: game.value.turn, point: "final", time, ending });
}
