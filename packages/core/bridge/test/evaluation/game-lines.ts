// Fixture game lines, so each test gives only the numbers it checks.

import type { AgentData, GameRecord, MetricsTurns } from "../../src/evaluation/game-data.js";
import type { GameData } from "../../src/evaluation/read-game.js";
import { LOG_EVENTS, type LogEventFields, type LogEventName } from "../../src/log-events.js";
import type { MetricsLine, MetricsPoint } from "../../src/metrics/metrics-file.js";
import { playerMetrics } from "../metrics/player-metrics.js";

export function logLine<Name extends LogEventName>(event: Name, fields: LogEventFields<Name>, time = new Date(0).toISOString()): string {
	return JSON.stringify({ time, level: LOG_EVENTS[event].level, event, msg: `A ${event} record`, ...fields });
}

const WRITE_TIME = "2026-11-28T12:00:00.000Z";

export function metricsLine(turn: number, player: number, score: number, write: { point?: MetricsPoint; time?: string; checkpoint?: string; ending?: MetricsLine["ending"] } = {}): string {
	const { point = "start", time = WRITE_TIME, checkpoint, ending } = write;

	return JSON.stringify({ turn, point, time, checkpoint, ...playerMetrics(player, score), ending });
}

// A game whose only agent has these records, as a measure's arguments.
export function agentGame(player: number, records: GameRecord[], metrics?: MetricsTurns): [GameData, AgentData] {
	const agent = { player, records, branch: records };

	return [{ agents: [agent], metrics, warnings: [] }, agent];
}

export function lines(...content: string[]): string {
	return content.map((line) => `${line}\n`).join("");
}
