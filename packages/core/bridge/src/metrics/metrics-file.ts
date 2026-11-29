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
export const METRICS_POINT = z.enum(["start", "final"]);

export type MetricsPoint = z.infer<typeof METRICS_POINT>;

// One line of the metrics file, which the evaluator reads back.
export const METRICS_LINE = z.object({
	turn: z.number(),
	point: METRICS_POINT.describe("start at the start of the agent's turn, and final when the bridge stops."),
	time: z.string().describe("When the lines were written, in ISO 8601 form. Every line of one write has the same time."),
	...PLAYER_METRICS.shape,
});

export type MetricsLine = z.infer<typeof METRICS_LINE>;

export interface MetricsWrite {
	turn: number;
	point: MetricsPoint;
	time: Date;
}

// The metrics file shares the log file's name, so a game's two files pair up.
export function metricsFilePath(logFile: string): string {
	return logFile.replace(/\.log$/, "") + ".metrics.jsonl";
}

// One JSON line for each player. Phase 2 has no checkpoint IDs, so a line
// carries the turn only.
export function metricsLines({ turn, point, time }: MetricsWrite, metrics: Metrics): string {
	return metrics.players.map((player) => `${JSON.stringify({ turn, point, time: time.toISOString(), ...player } satisfies MetricsLine)}\n`).join("");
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
// the game.
export async function writeFinalMetrics(client: TunerClient, logger: Logger, time: Date): Promise<void> {
	const turn = await readGameNumber(client, "Game.GetCurrentGameTurn()", "turn");

	if (!turn.ok) {
		logEvent(logger, "metrics_failed", `Wrote no final metrics: ${turn.error}`, { reason: turn.error });

		return;
	}

	await writeMetrics(client, logger, { turn: turn.value, point: "final", time });
}
