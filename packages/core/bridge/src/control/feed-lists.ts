// The feed's lists, the list each record takes, and their size, for the bridge
// and the window's page, which bundles it, as it imports only types.
// docs/design/core/bridge-window/page/feed.md has the feed.

import type { LogRecord, RecordCursor } from "../log.js";

// A record in the feed, and its cursor when the record is in a log file, so
// the page can ask for the records before it.
export interface FeedEntry {
	record: LogRecord;
	cursor?: RecordCursor;
}

export interface FeedLists {
	actions: FeedEntry[];
	logs: FeedEntry[];
}

export const FEED_SIZE = 500;

// An agent action goes in its own list, and every other record in the logs.
export const feedListOf = (record: LogRecord): keyof FeedLists => record.event === "action" ? "actions" : "logs";
