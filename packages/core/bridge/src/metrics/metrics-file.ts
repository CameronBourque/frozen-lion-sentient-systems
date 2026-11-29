// Appends the metrics lines after an agent turn ends, to a file next to the
// game's log file. docs/design/evaluation/metrics-line.md has the design.

import fs from "node:fs";
import { z } from "zod";
import type { Logger } from "../log.js";
import { logEvent } from "../log-events.js";
import type { TunerClient } from "../tuner/client.js";
import { type Metrics, PLAYER_METRICS, readMetrics } from "./metrics.js";

// One line of the metrics file, which the evaluator reads back.
export const METRICS_LINE = z.object({ turn: z.number(), ...PLAYER_METRICS.shape });

export type MetricsLine = z.infer<typeof METRICS_LINE>;

// The metrics file shares the log file's name, so a game's two files pair up.
export function metricsFilePath(logFile: string): string {
	return logFile.replace(/\.log$/, "") + ".metrics.jsonl";
}

// One JSON line for each player. Phase 2 has no checkpoint IDs, so a line
// carries the turn only.
export function metricsLines(turn: number, metrics: Metrics): string {
	return metrics.players.map((player) => `${JSON.stringify({ turn, ...player } satisfies MetricsLine)}\n`).join("");
}

// Warns and writes nothing when there is no log file, or when the metrics
// can't be read or written, so the turns go on.
export async function writeMetrics(client: TunerClient, logger: Logger, turn: number): Promise<void> {
	const logFile = logger.filePath;

	if (logFile === undefined) {
		logEvent(logger, "metrics_failed", `Wrote no metrics for turn ${turn}, because there is no log file to put them next to`, { turn, reason: "no log file" });

		return;
	}

	const metrics = await readMetrics(client);

	if (!metrics.ok) {
		logEvent(logger, "metrics_failed", `Wrote no metrics for turn ${turn}: ${metrics.error}`, { turn, reason: metrics.error });

		return;
	}

	const file = metricsFilePath(logFile);

	try {
		fs.appendFileSync(file, metricsLines(turn, metrics.value));
	} catch (error) {
		// fs only throws Errors.
		const reason = (error as Error).message;

		logEvent(logger, "metrics_failed", `Can't write the metrics file ${file}: ${reason}`, { turn, path: file, reason });
	}
}
