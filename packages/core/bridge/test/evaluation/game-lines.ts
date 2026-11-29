// Builds the lines of a fixture game's log and metrics file, so each test
// gives only the numbers it checks.

import { makeRecord } from "../../src/log.js";
import { LOG_EVENTS, type LogEventFields, type LogEventName } from "../../src/log-events.js";
import { playerMetrics } from "../metrics/player-metrics.js";

export function logLine<Name extends LogEventName>(event: Name, fields: LogEventFields<Name>): string {
	return JSON.stringify(makeRecord(new Date(0), LOG_EVENTS[event].level, event, `A ${event} record`, fields));
}

export function metricsLine(turn: number, player: number, score: number): string {
	return JSON.stringify({ turn, point: "start", time: "2026-11-28T12:00:00.000Z", ...playerMetrics(player, score) });
}

export function lines(...content: string[]): string {
	return content.map((line) => `${line}\n`).join("");
}
