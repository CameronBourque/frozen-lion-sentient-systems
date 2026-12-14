// The feed's lists, the list each record takes, and their size, for the bridge
// and the window's page, which bundles it, as it imports only types.
// docs/design/core/bridge-window/page/feed.md has the feed.

import type { LogRecord } from "../log.js";
import type { LogEventName } from "../log-events.js";

// Where a record's line starts: its log file's name, and the byte offset of
// the line in it. It names the record, so newer records don't move it.
export interface RecordCursor {
	file: string;
	offset: number;
}

// A record in the feed, and its cursor when the record is in a log file, so
// the page can ask for the records before it.
export interface FeedEntry {
	record: LogRecord;
	cursor?: RecordCursor;
}

// In the order the window shows them.
export const FEED_LIST_NAMES = ["actions", "notes", "logs"] as const;

export type FeedListName = typeof FEED_LIST_NAMES[number];

// The events each list takes. The logs take every other record, so a record
// of a new event shows somewhere.
const LIST_EVENTS: Record<Exclude<FeedListName, "logs">, LogEventName[]> = {
	actions: ["action"],
	notes: ["plan", "journal", "decision", "decision_result"],
};

const LIST_OF_EVENT = new Map<string, FeedListName>(Object.entries(LIST_EVENTS).flatMap(([list, events]) => events.map((event) => [event, list as FeedListName])));

export type FeedLists = Record<FeedListName, FeedEntry[]>;

// The records of a list before a cursor, oldest first, and whether the
// feed's files hold any older still.
export interface FeedPage {
	entries: FeedEntry[];
	more: boolean;
}

export const FEED_SIZE = 500;

export const feedListOf = (record: LogRecord): FeedListName => LIST_OF_EVENT.get(record.event) ?? "logs";
