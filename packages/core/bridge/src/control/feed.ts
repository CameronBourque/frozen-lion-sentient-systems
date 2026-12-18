// Feed: docs/design/core/bridge-window/page/feed/lists.md

import path from "node:path";
import type { Logger, RecordPlace } from "../log.js";
import { FEED_LIST_NAMES, FEED_SIZE, type FeedEntry, type FeedListName, type FeedLists, type FeedPage, feedListOf, type RecordCursor } from "./views/feed-lists.js";
import { readBefore } from "./feed-pages.js";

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

export interface Feed {
	lists(): FeedLists;
	page(request: PageRequest): Promise<PageResult>;
	startGame(): void;
	listen(listener: (event: FeedEvent) => void): () => void;
}

// The page sees a file's name, not its path, so it reads no other file.
const cursorOf = ({ path: file, offset }: RecordPlace): RecordCursor => ({ file: path.basename(file), offset });

const listsOf = (entries: (name: FeedListName) => FeedEntry[]): FeedLists => Object.fromEntries(FEED_LIST_NAMES.map((name) => [name, entries(name)])) as FeedLists;

// Create it before the launch's first record, which it takes.
export function createFeed(logger: Pick<Logger, "onRecord">, size = FEED_SIZE): Feed {
	let lists = listsOf(() => []);
	let files = new Map<string, string>();
	const listeners = new Set<(event: FeedEvent) => void>();
	const send = (event: FeedEvent): void => listeners.forEach((listener) => listener(event));

	logger.onRecord((record, place) => {
		const list = lists[feedListOf(record)];
		const cursor = place && cursorOf(place);

		// A record in no file is a gap, so the pages end after it.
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
