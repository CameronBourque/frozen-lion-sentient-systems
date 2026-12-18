// Feed list: docs/design/core/bridge-window/control/views.md#feed-list-view

import { FEED_SIZE, type FeedEntry, type FeedPage, type RecordCursor } from "./feed-lists.js";

// marker indexes the first new entry; drops counts the drops of the pages.
export interface FeedListState {
	entries: FeedEntry[];
	marker: number | undefined;
	more: boolean;
	loading: boolean;
	failure: string;
	drops: number;
}

export interface OlderAsk {
	state: FeedListState;
	cursor: RecordCursor;
	drop: number;
}

export type OlderAnswer =
	| { ok: true; page: FeedPage }
	| { ok: false; error: string };

export const EMPTY_LIST: FeedListState = { entries: [], marker: undefined, more: false, loading: false, failure: "", drops: 0 };

// Fewer than the bridge keeps means the list holds the whole game.
export function atBottom(state: FeedListState): FeedListState {
	const entries = state.entries.slice(-FEED_SIZE);

	return { entries, marker: undefined, more: entries.length === FEED_SIZE, loading: false, failure: "", drops: state.drops + 1 };
}

// A feed event replaces the list, which follows again.
export const withEntries = (state: FeedListState, entries: FeedEntry[]): FeedListState => atBottom({ ...state, entries });

// Scrolled up, it keeps every entry, under a marker from the first new one.
export function withEntry(state: FeedListState, entry: FeedEntry, follows: boolean): FeedListState {
	const added = { ...state, entries: [...state.entries, entry] };

	if (follows) {
		return atBottom(added);
	}

	return state.marker === undefined ? { ...added, marker: state.entries.length } : added;
}

// One page at a time, while the oldest has a cursor and older ones may be left.
export function askOlder(state: FeedListState): OlderAsk | undefined {
	const cursor = state.entries[0]?.cursor;

	if (state.loading || !state.more || cursor === undefined) {
		return undefined;
	}

	return { state: { ...state, loading: true }, cursor, drop: state.drops };
}

// A page after a drop is dropped; a failed one stops the asks until a drop.
export function withOlder(state: FeedListState, drop: number, answer: OlderAnswer): FeedListState {
	if (drop !== state.drops) {
		return state;
	}

	if (!answer.ok) {
		return { ...state, loading: false, more: false, failure: `Can't load older records: ${answer.error}` };
	}

	const { entries, more } = answer.page;

	return { ...state, loading: false, more, entries: [...entries, ...state.entries], marker: state.marker === undefined ? undefined : state.marker + entries.length };
}
