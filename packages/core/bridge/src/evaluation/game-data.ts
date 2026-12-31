// Game data: docs/design/evaluation/skill-measure/report.md

import type { z } from "zod";
import { LOG_EVENTS, type LogEventName } from "../log-events.js";
import { METRICS_LINE, type MetricsLine, type MetricsPoint } from "../metrics/metrics-file.js";

export type GameRecord = { [Name in LogEventName]: { event: Name } & z.infer<typeof LOG_EVENTS[Name]["fields"]> }[LogEventName];

export type MetricsTurn = Partial<Record<MetricsPoint, Map<number, MetricsLine>>>;

export type MetricsTurns = Map<number, MetricsTurn>;

// The lines of one write, by player.
export interface MetricsWritten extends Pick<MetricsLine, "turn" | "point" | "time" | "checkpoint"> {
	players: Map<number, MetricsLine>;
}

// The agent's own records, so a measure never checks whose a record is.
export interface AgentData {
	player: number;
	records: GameRecord[];
	// Those that name a turn of the branch that finished.
	branch: GameRecord[];
}

export interface Parsed<T> {
	value: T;
	warnings: string[];
}

// A crash mid-write can cut the last line, and one bad line hides nothing.
function readJsonLines(text: string, file: string, read: (value: unknown) => string | undefined): string[] {
	const warnings: string[] = [];

	text.split(/\r?\n/).forEach((content, index) => {
		if (content.trim() === "") {
			return;
		}

		let value: unknown;

		try {
			value = JSON.parse(content);
		} catch {
			warnings.push(`Skipped line ${index + 1} of ${file}, because it isn't valid JSON`);

			return;
		}

		const skipped = read(value);

		if (skipped !== undefined) {
			warnings.push(`Skipped line ${index + 1} of ${file}, because ${skipped}`);
		}
	});

	return warnings;
}

function isLogEventName(event: unknown): event is LogEventName {
	return typeof event === "string" && Object.hasOwn(LOG_EVENTS, event);
}

function eventOf(value: unknown): unknown {
	return typeof value === "object" && value !== null && "event" in value ? value.event : undefined;
}

export function parseLog(text: string, file: string): Parsed<GameRecord[]> {
	const records: GameRecord[] = [];
	const warnings = readJsonLines(text, file, (value) => {
		const event = eventOf(value);

		if (!isLogEventName(event)) {
			return undefined;
		}

		const fields = LOG_EVENTS[event].fields.safeParse(value);

		if (!fields.success) {
			return `its ${event} record doesn't match the schema`;
		}

		// The table gives the event's schema, so the fields match the event.
		records.push({ event, ...fields.data } as GameRecord);

		return undefined;
	});

	return { value: records, warnings };
}

export function parseMetrics(text: string, file: string): Parsed<MetricsWritten[]> {
	const writes: MetricsWritten[] = [];
	const warnings = readJsonLines(text, file, (value) => {
		const parsed = METRICS_LINE.safeParse(value);

		if (!parsed.success) {
			return "it doesn't match the metrics line schema";
		}

		const line = parsed.data;
		const { turn, point, time, checkpoint, player } = line;
		const last = writes.at(-1);

		if (last?.turn === turn && last.point === point && last.time === time) {
			last.players.set(player, line);
		} else {
			writes.push({ turn, point, time, checkpoint, players: new Map([[player, line]]) });
		}

		return undefined;
	});

	return { value: writes, warnings };
}

// A record that names no player belongs to the game, or to an older log.
function agentRecords(records: GameRecord[], player: number): GameRecord[] {
	return records.filter((record) => !("player" in record) || record.player === undefined || record.player === player);
}

export function endedTurns(records: GameRecord[]): number[] {
	return records.flatMap((record) => record.event === "turn_ended" ? [record.turn] : []);
}

export function gameAgents(records: GameRecord[], branch: GameRecord[]): AgentData[] {
	const players = new Set(records.flatMap((record) => record.event === "turn_ended" ? [record.player] : []));

	return [...players].sort((a, b) => a - b).map((player) => ({ player, records: agentRecords(records, player), branch: agentRecords(branch, player) }));
}
