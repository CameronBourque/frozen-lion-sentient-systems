// Parses one game's log and metrics file for the evaluator, skipping each bad
// line with a warning. docs/design/evaluation/skill-measure.md has the design.

import type { z } from "zod";
import { LOG_EVENTS, type LogEventName } from "../log-events.js";
import { METRICS_LINE, type MetricsLine, type MetricsPoint } from "../metrics/metrics-file.js";

// A log record of an event the evaluator reads, with the event's own fields.
export type GameRecord = { [Name in LogEventName]: { event: Name } & z.infer<typeof LOG_EVENTS[Name]["fields"]> }[LogEventName];

// The lines of a turn's latest write at each point, by player.
export type MetricsTurn = Partial<Record<MetricsPoint, Map<number, MetricsLine>>>;

export type MetricsTurns = Map<number, MetricsTurn>;

export interface Parsed<T> {
	value: T;
	warnings: string[];
}

// Gives read each line's JSON, and returns the warnings in line order. read
// returns why it skipped a line. A game that crashed mid-write can leave a
// cut-off last line, and one bad line shouldn't hide the rest of the game.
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

// Keeps the records of the events in LOG_EVENTS, in log order, and drops the
// rest.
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

		// The schema is the one the table gives the event, so the fields
		// match the event.
		records.push({ event, ...fields.data } as GameRecord);

		return undefined;
	});

	return { value: records, warnings };
}

// A turn replayed after a load writes its lines again. A write's lines share a
// time, and the file holds the writes in order, so a write with a new time
// replaces the whole earlier write, and a player who left drops out.
export function parseMetrics(text: string, file: string): Parsed<MetricsTurns> {
	const turns: MetricsTurns = new Map();
	const warnings = readJsonLines(text, file, (value) => {
		const parsed = METRICS_LINE.safeParse(value);

		if (!parsed.success) {
			return "it doesn't match the metrics line schema";
		}

		const line = parsed.data;
		const turn = turns.get(line.turn) ?? {};
		const kept = turn[line.point];
		const players = kept !== undefined && [...kept.values()][0].time === line.time ? kept : new Map<number, MetricsLine>();

		players.set(line.player, line);
		turn[line.point] = players;
		turns.set(line.turn, turn);

		return undefined;
	});

	return { value: turns, warnings };
}

// The agent is the player that ends turns through the bridge, because the
// metrics lines list every player the same way. Phase 2 has one agent, so a
// second player's turns are left out of the measure, with a warning.
export function agentPlayer(records: GameRecord[]): Parsed<number | undefined> {
	const players = [...new Set(records.flatMap((record) => record.event === "turn_ended" ? [record.player] : []))];
	const warnings = players.length > 1 ? [`Players ${players.join(", ")} all ended turns, so only player ${players[0]} is measured`] : [];

	return { value: players[0], warnings };
}
