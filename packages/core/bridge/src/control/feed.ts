// The current game's newest log records, which the bridge window shows: the
// agent actions in one list, and the other records in another.
// docs/design/core/bridge-window/status-view.md has the feed.

import type { LogRecord, Logger } from "../log.js";
import { FEED_SIZE } from "./feed-size.js";

export interface FeedLists {
	actions: LogRecord[];
	logs: LogRecord[];
}

// A feed event replaces both lists, and a log event adds a record to one.
export type FeedEvent =
	| { type: "feed" } & FeedLists
	| { type: "log"; record: LogRecord };

// lists gives a copy of both lists, oldest first. startGame empties them for
// a game that loads. listen calls the listener with each event from then on,
// and returns a call that stops it.
export interface Feed {
	lists(): FeedLists;
	startGame(): void;
	listen(listener: (event: FeedEvent) => void): () => void;
}

// Takes each record the logger writes from now on, so create it before the
// first record of the launch.
export function createFeed(logger: Pick<Logger, "onRecord">, size = FEED_SIZE): Feed {
	const lists: FeedLists = { actions: [], logs: [] };
	const listeners = new Set<(event: FeedEvent) => void>();
	const send = (event: FeedEvent): void => listeners.forEach((listener) => listener(event));

	logger.onRecord((record) => {
		const list = record.event === "action" ? lists.actions : lists.logs;

		list.push(record);

		if (list.length > size) {
			list.shift();
		}

		send({ type: "log", record });
	});

	return {
		lists: () => ({ actions: [...lists.actions], logs: [...lists.logs] }),
		startGame: () => {
			lists.actions = [];
			lists.logs = [];
			send({ type: "feed", actions: [], logs: [] });
		},
		listen: (listener) => {
			listeners.add(listener);

			return () => listeners.delete(listener);
		},
	};
}
