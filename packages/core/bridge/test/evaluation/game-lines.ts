// Builds the lines of a fixture game's log and metrics file, so each test
// gives only the numbers it checks.

import { LOG_EVENTS, type LogEventFields, type LogEventName } from "../../src/log-events.js";
import type { MetricsPoint } from "../../src/metrics/metrics-file.js";
import { playerMetrics } from "../metrics/player-metrics.js";

// A record as the log file holds it, at the Unix epoch unless time names
// another.
export function logLine<Name extends LogEventName>(event: Name, fields: LogEventFields<Name>, time = new Date(0).toISOString()): string {
	return JSON.stringify({ time, level: LOG_EVENTS[event].level, event, msg: `A ${event} record`, ...fields });
}

const WRITE_TIME = "2026-11-28T12:00:00.000Z";

// A start line of the write at WRITE_TIME, unless write names another.
export function metricsLine(turn: number, player: number, score: number, write: { point?: MetricsPoint; time?: string } = {}): string {
	const { point = "start", time = WRITE_TIME } = write;

	return JSON.stringify({ turn, point, time, ...playerMetrics(player, score) });
}

export function lines(...content: string[]): string {
	return content.map((line) => `${line}\n`).join("");
}
