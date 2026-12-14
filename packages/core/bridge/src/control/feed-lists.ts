// The feed's lists, the list each record takes, and their size, for the bridge
// and the window's page, which bundles it, as it imports only types.
// docs/design/core/bridge-window/page/feed.md has the feed.

import type { LogRecord } from "../log.js";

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

export const FEED_LIST_NAMES = ["actions", "logs"] as const;

export type FeedListName = typeof FEED_LIST_NAMES[number];

export type FeedLists = Record<FeedListName, FeedEntry[]>;

// The records of a list before a cursor, oldest first, and whether the
// feed's files hold any older still.
export interface FeedPage {
	entries: FeedEntry[];
	more: boolean;
}

export const FEED_SIZE = 500;

// An agent action goes in its own list, and every other record in the logs.
export const feedListOf = (record: LogRecord): FeedListName => record.event === "action" ? "actions" : "logs";
