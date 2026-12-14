// The current game's newest log records, which the bridge window shows, in
// two lists, and the log files that hold them.
// docs/design/core/bridge-window/page/feed.md has the feed.

import type { Logger } from "../log.js";
import { FEED_SIZE, type FeedEntry, type FeedLists, feedListOf } from "./feed-lists.js";

// A feed event replaces both lists, and a log event adds a record to one.
export type FeedEvent =
	| { type: "feed" } & FeedLists
	| { type: "log" } & FeedEntry;

// lists gives a copy of both lists, oldest first. files gives the names of
// the log files that hold the current game's records, oldest first, which
// pages may read back through. startGame empties both. listen calls the
// listener with each event from then on, and returns a call that stops it.
export interface Feed {
	lists(): FeedLists;
	files(): string[];
	startGame(): void;
	listen(listener: (event: FeedEvent) => void): () => void;
}

// Takes each record the logger writes from now on, so create it before the
// first record of the launch.
export function createFeed(logger: Pick<Logger, "onRecord">, size = FEED_SIZE): Feed {
	const lists: FeedLists = { actions: [], logs: [] };
	let files: string[] = [];
	const listeners = new Set<(event: FeedEvent) => void>();
	const send = (event: FeedEvent): void => listeners.forEach((listener) => listener(event));

	logger.onRecord((record, cursor) => {
		const list = lists[feedListOf(record)];

		// A record outside a file is a gap in the files, so a page that read
		// back past it would skip it. The pages end after the gap instead.
		if (!cursor) {
			files = [];
		} else if (!files.includes(cursor.file)) {
			files.push(cursor.file);
		}

		list.push({ record, cursor });

		if (list.length > size) {
			list.shift();
		}

		send({ type: "log", record, cursor });
	});

	return {
		lists: () => ({ actions: [...lists.actions], logs: [...lists.logs] }),
		files: () => [...files],
		startGame: () => {
			lists.actions = [];
			lists.logs = [];
			files = [];
			send({ type: "feed", actions: [], logs: [] });
		},
		listen: (listener) => {
			listeners.add(listener);

			return () => listeners.delete(listener);
		},
	};
}
