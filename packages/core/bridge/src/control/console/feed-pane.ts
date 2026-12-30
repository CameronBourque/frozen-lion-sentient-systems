// Feed pane: docs/design/core/bridge-window/console/full-screen/feed-pane.md

import type { ConsoleLevel } from "../../console-output.js";
import type { LogRecord } from "../../log.js";
import type { Feed } from "../feed.js";
import { EMPTY_LIST, type FeedListState, askOlder, atBottom, withEntries, withEntry, withOlder } from "../views/feed-list.js";
import { FEED_LIST_NAMES, FEED_SIZE, type FeedEntry, type FeedListName, feedListOf } from "../views/feed-lists.js";
import { type FeedRow, feedRow } from "../views/feed-rows.js";
import type { PaneLine } from "./pane-view.js";

// replaced: a load emptied the lists, so each list's view follows again.
export type PaneChange = "changed" | "replaced";

// held: scrolled up; oldest: scrolled up to the list's oldest line.
export type ListPlace = "follows" | "held" | "oldest";

export interface FeedPane {
	lines: (list: FeedListName) => readonly PaneLine[];
	scrolled: (list: FeedListName, place: ListPlace) => void;
	onChange: (listener: (change: PaneChange) => void) => () => void;
}

const INDENT = "  ";

const MARKER = "New records";

const LEVELS: Partial<Record<LogRecord["level"], ConsoleLevel>> = { warn: "warn", error: "error" };

// A pane line has one colour, so a failed action or note shows as an error.
function rowLine(number: number, row: FeedRow): PaneLine {
	if (row.shape === "log") {
		return { number, text: `${row.time}  ${row.label === undefined ? "" : `${row.label}: `}${row.text}`, level: LEVELS[row.level] ?? "log" };
	}

	const under = [row.detail, row.failure].filter((part) => part !== undefined).map((part) => `\n${INDENT}${part}`);

	return { number, text: `${row.time}  ${row.agent}  ${row.kind}  ${row.text}${under.join("")}`, level: row.failure === undefined ? "log" : "error" };
}

// Newer entries count up and older pages down; the marker sits between numbers.
interface PaneList {
	state: FeedListState;
	follows: boolean;
	numbers: Map<FeedEntry, number>;
	newest: number;
	oldest: number;
	lines: PaneLine[];
}

const emptyList = (): PaneList => ({ state: EMPTY_LIST, follows: true, numbers: new Map(), newest: 0, oldest: 0, lines: [] });

function numbered(list: PaneList, next: FeedListState): void {
	const known = new Set(next.entries);

	for (const entry of list.numbers.keys()) {
		if (!known.has(entry)) {
			list.numbers.delete(entry);
		}
	}

	const firstKnown = next.entries.findIndex((entry) => list.numbers.has(entry));
	const older = firstKnown === -1 ? 0 : firstKnown;

	for (let index = older - 1; index >= 0; index -= 1) {
		list.oldest -= 1;
		list.numbers.set(next.entries[index], list.oldest);
	}

	for (const entry of next.entries.slice(older)) {
		if (!list.numbers.has(entry)) {
			list.numbers.set(entry, list.newest);
			list.newest += 1;
		}
	}
}

function linesOf({ state, numbers }: PaneList): PaneLine[] {
	const numberOf = (entry: FeedEntry): number => numbers.get(entry) as number;
	const lines = state.entries.map((entry) => rowLine(numberOf(entry), feedRow(entry.record)));

	if (state.marker !== undefined) {
		lines.splice(state.marker, 0, { number: numberOf(state.entries[state.marker]) - 0.5, text: MARKER, level: "log" });
	}

	// A failed page came from a list with records, so lines sit under it.
	if (state.failure !== "") {
		lines.unshift({ number: lines[0].number - 0.5, text: state.failure, level: "error" });
	}

	return lines;
}

// Takes the lists the feed holds now, then each record as the feed adds it.
export function createFeedPane(feed: Pick<Feed, "lists" | "listen" | "page">): FeedPane {
	const lists = Object.fromEntries(FEED_LIST_NAMES.map((name) => [name, emptyList()])) as Record<FeedListName, PaneList>;
	const listeners = new Set<(change: PaneChange) => void>();
	const tell = (change: PaneChange): void => listeners.forEach((listener) => listener(change));

	const set = (name: FeedListName, next: FeedListState): void => {
		const list = lists[name];

		numbered(list, next);
		list.state = next;
		list.lines = linesOf(list);
	};

	const fill = (entries: Record<FeedListName, FeedEntry[]>): void => {
		FEED_LIST_NAMES.forEach((name) => {
			lists[name].follows = true;
			set(name, withEntries(lists[name].state, entries[name]));
		});
	};

	// Read in the bridge, with no HTTP, from the files the feed lists.
	const loadOlder = async (name: FeedListName): Promise<void> => {
		const ask = askOlder(lists[name].state);

		if (ask === undefined) {
			return;
		}

		lists[name].state = ask.state;

		const result = await feed.page({ list: name, cursor: ask.cursor, count: FEED_SIZE });

		set(name, withOlder(lists[name].state, ask.drop, result.ok ? result : { ok: false, error: result.errors.join(". ") }));
		tell("changed");
	};

	fill(feed.lists());

	feed.listen((event) => {
		if (event.type === "feed") {
			fill(event);
			tell("replaced");

			return;
		}

		const name = feedListOf(event.record);

		set(name, withEntry(lists[name].state, event, lists[name].follows));
		tell("changed");
	});

	return {
		lines: (list) => lists[list].lines,
		scrolled: (name, place) => {
			const list = lists[name];
			const followsAgain = place === "follows" && !list.follows;

			list.follows = place === "follows";

			if (followsAgain) {
				set(name, atBottom(list.state));
			} else if (place === "oldest") {
				void loadOlder(name);
			}
		},
		onChange: (listener) => {
			listeners.add(listener);

			return () => listeners.delete(listener);
		},
	};
}
