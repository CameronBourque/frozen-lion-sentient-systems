// The current game's newest log records, which the bridge window shows, in
// its lists, and the pages of older records from the log files that hold them.
// docs/design/core/bridge-window/page/feed/lists.md has the feed.

import path from "node:path";
import type { Logger, RecordPlace } from "../log.js";
import { FEED_LIST_NAMES, FEED_SIZE, type FeedEntry, type FeedListName, type FeedLists, type FeedPage, feedListOf, type RecordCursor } from "./feed-lists.js";
import { readBefore } from "./feed-pages.js";

// A feed event replaces every list, and a log event adds a record to one.
export type FeedEvent =
	| { type: "feed" } & FeedLists
	| { type: "log" } & FeedEntry;

export interface PageRequest {
	list: FeedListName;
	cursor: RecordCursor;
	count: number;
}

export type PageResult =
	| { ok: true; page: FeedPage }
	| { ok: false; errors: string[] };

// lists gives a copy of each list, oldest first. page reads the records of a
// list before a cursor from the current game's log files. startGame empties
// the lists and the files. listen calls the listener with each event from then
// on, and returns a call that stops it.
export interface Feed {
	lists(): FeedLists;
	page(request: PageRequest): Promise<PageResult>;
	startGame(): void;
	listen(listener: (event: FeedEvent) => void): () => void;
}

// The page sees a file's name, not its path, so it can only name a file that
// the feed lists, and the path's folders stay in the bridge.
const cursorOf = ({ path: file, offset }: RecordPlace): RecordCursor => ({ file: path.basename(file), offset });

const listsOf = (entries: (name: FeedListName) => FeedEntry[]): FeedLists => Object.fromEntries(FEED_LIST_NAMES.map((name) => [name, entries(name)])) as FeedLists;

// Takes each record the logger writes from now on, so create it before the
// first record of the launch.
export function createFeed(logger: Pick<Logger, "onRecord">, size = FEED_SIZE): Feed {
	let lists = listsOf(() => []);
	// The current game's log files, by name, oldest first.
	let files = new Map<string, string>();
	const listeners = new Set<(event: FeedEvent) => void>();
	const send = (event: FeedEvent): void => listeners.forEach((listener) => listener(event));

	logger.onRecord((record, place) => {
		const list = lists[feedListOf(record)];
		const cursor = place && cursorOf(place);

		// A record outside a file is a gap in the files, so a page that read
		// back past it would skip it. The pages end after the gap instead.
		if (place === undefined) {
			files = new Map();
		} else if (!files.has(path.basename(place.path))) {
			files.set(path.basename(place.path), place.path);
		}

		list.push({ record, cursor });

		if (list.length > size) {
			list.shift();
		}

		send({ type: "log", record, cursor });
	});

	return {
		lists: () => listsOf((name) => [...lists[name]]),
		page: async ({ list, cursor, count }) => {
			const names = [...files.keys()];
			const index = names.indexOf(cursor.file);

			if (index === -1) {
				return { ok: false, errors: [`The log file ${cursor.file} doesn't hold the current game's records`] };
			}

			const paths = [...files.values()].slice(0, index + 1);
			const { records, more } = await readBefore(paths, cursor.offset, (record) => feedListOf(record) === list, count);

			return { ok: true, page: { entries: records.map(({ record, place }) => ({ record, cursor: cursorOf(place) })), more } };
		},
		startGame: () => {
			lists = listsOf(() => []);
			files = new Map();
			send({ type: "feed", ...listsOf(() => []) });
		},
		listen: (listener) => {
			listeners.add(listener);

			return () => listeners.delete(listener);
		},
	};
}
