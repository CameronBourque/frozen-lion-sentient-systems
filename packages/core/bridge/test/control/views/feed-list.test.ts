import { describe, expect, test } from "vitest";
import { EMPTY_LIST, askOlder, atBottom, withEntries, withEntry, withOlder } from "../../../src/control/views/feed-list.js";
import { FEED_SIZE, type FeedEntry } from "../../../src/control/views/feed-lists.js";

const entry = (offset: number, cursor = true): FeedEntry => ({
	record: { time: "2026-12-11T15:04:05.000Z", level: "info", event: "line", msg: `${offset}` },
	...cursor ? { cursor: { file: "a.log", offset } } : {},
});

const entries = (count: number, from = 0): FeedEntry[] => Array.from({ length: count }, (_, index) => entry(from + index));

const offsets = (list: FeedEntry[]): number[] => list.map(({ record }) => Number(record.msg));

const FULL = withEntries(EMPTY_LIST, entries(FEED_SIZE, 1000));

describe("the feed list view", () => {
	test("keeps the newest records of a feed event, and may page back only when it holds as many as the bridge keeps", () => {
		const replaced = withEntries(EMPTY_LIST, entries(FEED_SIZE + 2));

		expect(replaced.entries).toHaveLength(FEED_SIZE);
		expect(offsets(replaced.entries)[0]).toBe(2);
		expect(replaced).toMatchObject({ more: true, marker: undefined, failure: "", drops: 1 });
		expect(withEntries(EMPTY_LIST, entries(3)).more).toBe(false);
	});

	test("keeps the newest while it follows", () => {
		const added = withEntry(FULL, entry(5000), true);

		expect(added.entries).toHaveLength(FEED_SIZE);
		expect(offsets(added.entries).at(-1)).toBe(5000);
		expect(added.marker).toBeUndefined();
	});

	test("keeps every record while scrolled up, under a marker from the first new one", () => {
		const first = withEntry(FULL, entry(5000), false);
		const second = withEntry(first, entry(5001), false);

		expect(second.entries).toHaveLength(FEED_SIZE + 2);
		expect(second.marker).toBe(FEED_SIZE);
	});

	test("drops the pages, the marker, and a failure back at the bottom, and counts the drop", () => {
		const scrolled = withEntry({ ...FULL, failure: "Can't load older records: gone", more: false }, entry(5000), false);
		const bottom = atBottom(scrolled);

		expect(bottom.entries).toHaveLength(FEED_SIZE);
		expect(bottom).toMatchObject({ marker: undefined, failure: "", more: true, loading: false, drops: FULL.drops + 1 });
	});

	test("asks for the page before its oldest record, one at a time", () => {
		const ask = askOlder(FULL);

		expect(ask).toEqual({ state: { ...FULL, loading: true }, cursor: { file: "a.log", offset: 1000 }, drop: FULL.drops });
		expect(askOlder(ask!.state)).toBeUndefined();
	});

	test("asks for nothing when no older record is left, or its oldest has no cursor", () => {
		expect(askOlder(withEntries(EMPTY_LIST, entries(3)))).toBeUndefined();
		expect(askOlder({ ...FULL, entries: [entry(0, false), ...FULL.entries.slice(1)] })).toBeUndefined();
	});

	test("puts a page above its records, and moves the marker down with them", () => {
		const scrolled = withEntry(FULL, entry(5000), false);
		const ask = askOlder(scrolled)!;
		const paged = withOlder(ask.state, ask.drop, { ok: true, page: { entries: entries(2, 998), more: false } });

		expect(offsets(paged.entries).slice(0, 3)).toEqual([998, 999, 1000]);
		expect(paged).toMatchObject({ loading: false, more: false, marker: FEED_SIZE + 2 });
	});

	test("says why a page didn't load, and asks no more", () => {
		const ask = askOlder(FULL)!;
		const failed = withOlder(ask.state, ask.drop, { ok: false, error: "The bridge answered 500" });

		expect(failed).toMatchObject({ loading: false, more: false, failure: "Can't load older records: The bridge answered 500" });
		expect(askOlder(failed)).toBeUndefined();
	});

	test("drops a page that answers after a drop", () => {
		const ask = askOlder(FULL)!;
		const dropped = atBottom(ask.state);

		expect(withOlder(dropped, ask.drop, { ok: true, page: { entries: entries(2, 998), more: true } })).toBe(dropped);
	});
});
