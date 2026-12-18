// Feed pane: docs/design/core/bridge-window/console/full-screen/feed-pane.md

import type { ConsoleLevel } from "../../console-output.js";
import type { LogRecord } from "../../log.js";
import type { Feed } from "../feed.js";
import { FEED_LIST_NAMES, FEED_SIZE, type FeedEntry, type FeedListName, feedListOf } from "../views/feed-lists.js";
import { type FeedRow, feedRow } from "../views/feed-rows.js";
import type { PaneLine } from "./pane-view.js";

// replaced: a load emptied the lists, so each list's view follows again.
export type PaneChange = "added" | "replaced";

export interface FeedPane {
	lines: (list: FeedListName) => readonly PaneLine[];
	onChange: (listener: (change: PaneChange) => void) => () => void;
}

const INDENT = "  ";

const LEVELS: Partial<Record<LogRecord["level"], ConsoleLevel>> = { warn: "warn", error: "error" };

// A pane line has one colour, so a failed action or note shows as an error.
function rowLine({ number, row }: { number: number; row: FeedRow }): PaneLine {
	if (row.shape === "log") {
		return { number, text: `${row.time}  ${row.label === undefined ? "" : `${row.label}: `}${row.text}`, level: LEVELS[row.level] ?? "log" };
	}

	const under = [row.detail, row.failure].filter((part) => part !== undefined).map((part) => `\n${INDENT}${part}`);

	return { number, text: `${row.time}  ${row.kind}  ${row.text}${under.join("")}`, level: row.failure === undefined ? "log" : "error" };
}

// Takes the lists the feed holds now, then each record as the feed adds it.
export function createFeedPane(feed: Pick<Feed, "lists" | "listen">, size = FEED_SIZE): FeedPane {
	const lists = Object.fromEntries(FEED_LIST_NAMES.map((name) => [name, [] as PaneLine[]])) as Record<FeedListName, PaneLine[]>;
	const listeners = new Set<(change: PaneChange) => void>();
	// Each list counts its own, as a held view needs no gaps between them.
	const added = Object.fromEntries(FEED_LIST_NAMES.map((name) => [name, 0])) as Record<FeedListName, number>;

	const add = ({ record }: FeedEntry): void => {
		const name = feedListOf(record);
		const list = lists[name];

		list.push(rowLine({ number: added[name], row: feedRow(record) }));
		added[name] += 1;

		if (list.length > size) {
			list.shift();
		}
	};

	const fill = (entries: Record<FeedListName, FeedEntry[]>): void => {
		FEED_LIST_NAMES.forEach((name) => {
			lists[name] = [];
			entries[name].forEach(add);
		});
	};

	fill(feed.lists());

	feed.listen((event) => {
		if (event.type === "feed") {
			fill(event);
		} else {
			add(event);
		}

		listeners.forEach((listener) => listener(event.type === "feed" ? "replaced" : "added"));
	});

	return {
		lines: (list) => lists[list],
		onChange: (listener) => {
			listeners.add(listener);

			return () => listeners.delete(listener);
		},
	};
}
