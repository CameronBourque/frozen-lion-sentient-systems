// Feed lists: docs/design/core/bridge-window/page/feed/lists.md

import type { LogRecord } from "../../log.js";
import type { LogEventName } from "../../log-events.js";
import { ACTION_LEVEL, type LogLevel } from "../../log-levels.js";

export interface RecordCursor {
	file: string;
	offset: number;
}

export interface FeedEntry {
	record: LogRecord;
	cursor?: RecordCursor;
}

// In the order the window shows them.
export const FEED_LIST_NAMES = ["actions", "notes", "logs"] as const;

export type FeedListName = typeof FEED_LIST_NAMES[number];

export const FEED_LISTS = {
	actions: { events: ["action"], level: ACTION_LEVEL },
	notes: { events: ["plan", "journal", "decision", "decision_result"], level: ACTION_LEVEL },
	logs: { events: [], level: "error" },
} as const satisfies Record<FeedListName, { events: readonly LogEventName[]; level: LogLevel }>;

const LIST_OF_EVENT = new Map<string, FeedListName>(FEED_LIST_NAMES.flatMap((list) => FEED_LISTS[list].events.map((event) => [event, list])));

export type FeedLists = Record<FeedListName, FeedEntry[]>;

export interface FeedPage {
	entries: FeedEntry[];
	more: boolean;
}

export const FEED_SIZE = 500;

export const feedListOf = (record: LogRecord): FeedListName => LIST_OF_EVENT.get(record.event) ?? "logs";
