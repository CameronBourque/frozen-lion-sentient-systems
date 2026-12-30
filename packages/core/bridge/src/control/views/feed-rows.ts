// Feed rows: docs/design/core/bridge-window/control/views.md#feed-view

import type { LogEventFields } from "../../log-events.js";
import { LOG_LEVELS, type LogLevel, writesLevel } from "../../log-levels.js";
import type { LogRecord } from "../../log.js";
import { agentLabel } from "./agent-label.js";
import { FEED_LIST_NAMES, FEED_LISTS, type FeedListName, feedListOf } from "./feed-lists.js";

// An agent's action or note; failure holds the mark and its reason.
export interface KindRow {
	shape: "kind";
	time: string;
	agent: string;
	kind: string;
	text: string;
	detail?: string;
	failure?: string;
}

// label is the word the console prints before a warning or an error.
export interface LogRow {
	shape: "log";
	time: string;
	level: LogLevel;
	label?: string;
	text: string;
}

export type FeedRow = KindRow | LogRow;

export interface FeedTab {
	name: FeedListName;
	label: string;
	off: boolean;
	reason: string;
}

// shown is Logs while the chosen list is off; note names every list off.
export interface FeedTabs {
	tabs: FeedTab[];
	shown: FeedListName;
	note: string;
}

type ActionRecord = LogRecord & LogEventFields<"action">;

type NoteEvent = typeof FEED_LISTS.notes.events[number];

type AgentRecord = ActionRecord | (LogRecord & LogEventFields<NoteEvent>);

type Kinded = Omit<KindRow, "shape" | "time" | "agent" | "failure">;

// records names what the log leaves out while the list is off.
const LIST_LABELS: Record<FeedListName, { label: string; records: string }> = {
	actions: { label: "Actions", records: "agent actions" },
	notes: { label: "Notes", records: "the agent's notes" },
	logs: { label: "Logs", records: "log lines" },
};

const LEVEL_LABELS: Partial<Record<LogLevel, string>> = { warn: "warning", error: "error" };

const clockOf = (time: string): string => new Date(time).toLocaleTimeString("en-US");

// Found city for found_city.
function words(name: string): string {
	const spaced = name.toLowerCase().replaceAll("_", " ");

	return spaced.charAt(0).toUpperCase() + spaced.slice(1);
}

const NOTES: { [Name in NoteEvent]: (record: LogEventFields<Name>) => Kinded } = {
	plan: ({ plan }) => ({ kind: "Plan", text: plan }),
	journal: ({ entry }) => ({ kind: "Journal", text: entry }),
	decision: ({ id, decision, reason }) => ({ kind: id === undefined ? "Decision" : `Decision ${id}`, text: decision, detail: `Because: ${reason}` }),
	decision_result: ({ id, result }) => ({ kind: `Result of ${id}`, text: result }),
};

function kindRow(record: AgentRecord, kinded: Kinded, failed: string): KindRow {
	const { time, ok, failure } = record;

	return { shape: "kind", time: clockOf(time), agent: agentLabel(record), ...kinded, ...ok ? {} : { failure: `${failed}: ${failure ?? "no reason given"}` } };
}

// An action is named by its order, for a tool that takes many, or by its tool.
const ROWS: Record<FeedListName, (record: LogRecord) => FeedRow> = {
	actions: (record) => {
		const action = record as ActionRecord;

		return kindRow(action, { kind: words(action.order ?? action.tool), text: action.reason }, "Failed");
	},
	notes: (record) => kindRow(record as LogRecord & LogEventFields<NoteEvent>, NOTES[record.event as NoteEvent](record as never), "Not saved"),
	logs: ({ time, level, msg }) => ({ shape: "log", time: clockOf(time), level, ...LEVEL_LABELS[level] === undefined ? {} : { label: LEVEL_LABELS[level] }, text: msg }),
};

// The record's list decides its row, so a row matches the list it sits in.
export const feedRow = (record: LogRecord): FeedRow => ROWS[feedListOf(record)](record);

const noisiest = (levels: LogLevel[]): LogLevel => LOG_LEVELS[Math.max(...levels.map((level) => LOG_LEVELS.indexOf(level)))];

const offReason = (logLevel: LogLevel, off: FeedListName[]): string => `The log level is ${logLevel}, which leaves out ${off.map((name) => LIST_LABELS[name].records).join(" and ")}. Set logLevel to ${noisiest(off.map((name) => FEED_LISTS[name].level))} or noisier in the config file to see them.`;

// A list is off while the log leaves out its records; before a status, none is.
export function feedTabs(logLevel: LogLevel | undefined, chosen: FeedListName): FeedTabs {
	const off = FEED_LIST_NAMES.filter((name) => logLevel !== undefined && !writesLevel(logLevel, FEED_LISTS[name].level));
	const tabs = FEED_LIST_NAMES.map((name) => ({
		name,
		label: LIST_LABELS[name].label,
		off: off.includes(name),
		reason: off.includes(name) ? offReason(logLevel as LogLevel, [name]) : "",
	}));

	return { tabs, shown: off.includes(chosen) ? "logs" : chosen, note: off.length === 0 ? "" : offReason(logLevel as LogLevel, off) };
}
