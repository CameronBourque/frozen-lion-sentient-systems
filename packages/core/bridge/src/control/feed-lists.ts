// The feed's lists, the list each record takes, and their size, for the bridge
// and the window's page, which bundles it, as it imports only types.
// docs/design/core/bridge-window/status-view.md has the feed.

import type { LogRecord } from "../log.js";

export interface FeedLists {
	actions: LogRecord[];
	logs: LogRecord[];
}

export const FEED_SIZE = 500;

// An agent action goes in its own list, and every other record in the logs.
export const feedListOf = (record: LogRecord): keyof FeedLists => record.event === "action" ? "actions" : "logs";
