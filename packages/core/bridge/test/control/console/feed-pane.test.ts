// Tests: docs/design/core/bridge-window/console/full-screen/feed-pane.md

import { describe, expect, test, vi } from "vitest";
import { createFeedPane } from "../../../src/control/console/feed-pane.js";
import type { FeedEvent, PageRequest, PageResult } from "../../../src/control/feed.js";
import { FEED_SIZE, type FeedEntry, type FeedLists } from "../../../src/control/views/feed-lists.js";
import type { LogRecord } from "../../../src/log.js";

const TIME = "2026-12-11T15:04:05.000Z";
const CLOCK = new Date(TIME).toLocaleTimeString("en-US");

const line = (msg: string, level: LogRecord["level"] = "info", offset?: number): FeedEntry => ({
	record: { time: TIME, level, event: "line", msg },
	...offset === undefined ? {} : { cursor: { file: "a.log", offset } },
});

// As many log lines as the bridge keeps, each in a file, named by its offset.
const fullLogs = (from = 1000): FeedEntry[] => Array.from({ length: FEED_SIZE }, (_, index) => line(`${from + index}`, "info", from + index));

const texts = (lines: readonly { text: string }[]): string[] => lines.map(({ text }) => text.replace(`${CLOCK}  `, ""));

const action = (reason: string, fields: Record<string, unknown> = {}): FeedEntry => ({ record: { time: TIME, level: "decisions", event: "action", msg: reason, tool: "end_turn", player: 0, playerName: "Dido", reason, args: {}, ok: true, ...fields } });

const EMPTY: FeedLists = { actions: [], notes: [], logs: [] };

function feedOf(lists: FeedLists = EMPTY, answer: PageResult = { ok: true, page: { entries: [], more: false } }) {
	const listeners = new Set<(event: FeedEvent) => void>();

	return {
		lists: () => lists,
		page: vi.fn<(request: PageRequest) => Promise<PageResult>>(() => Promise.resolve(answer)),
		listen: (listener: (event: FeedEvent) => void) => {
			listeners.add(listener);

			return () => listeners.delete(listener);
		},
		send: (event: FeedEvent) => listeners.forEach((listener) => listener(event)),
	};
}

describe("createFeedPane", () => {
	test("starts with the lists the feed holds, as lines of the feed view's rows", () => {
		const pane = createFeedPane(feedOf({ ...EMPTY, actions: [action("Done")], logs: [line("Connected"), line("Slow", "warn")] }));

		expect(pane.lines("actions")).toEqual([{ number: 0, text: `${CLOCK}  Dido  End turn  Done`, level: "log" }]);
		expect(pane.lines("logs")).toEqual([
			{ number: 0, text: `${CLOCK}  Connected`, level: "log" },
			{ number: 1, text: `${CLOCK}  warning: Slow`, level: "warn" },
		]);
	});

	test("puts a detail and a failure under the text, and shows a failed row as an error", () => {
		const decision: FeedEntry = { record: { time: TIME, level: "decisions", event: "decision", msg: "", player: 0, decision: "Settle.", reason: "Fish.", ok: false, failure: "disk full" } };
		const pane = createFeedPane(feedOf({ ...EMPTY, notes: [decision] }));

		expect(pane.lines("notes")).toEqual([{ number: 0, text: `${CLOCK}  Player 0  Decision  Settle.\n  Because: Fish.\n  Not saved: disk full`, level: "error" }]);
	});

	test("adds each record to its list, numbered on, keeps the newest while it follows, and tells its listeners", () => {
		const feed = feedOf({ ...EMPTY, logs: fullLogs() });
		const pane = createFeedPane(feed);
		const changes: string[] = [];

		pane.onChange((change) => changes.push(change));
		feed.send({ type: "log", ...line("new") });

		expect(pane.lines("logs")).toHaveLength(FEED_SIZE);
		expect(pane.lines("logs").at(-1)).toEqual({ number: FEED_SIZE, text: `${CLOCK}  new`, level: "log" });
		expect(changes).toEqual(["changed"]);
	});

	test("keeps every record while scrolled up, under a marker, and drops it once it follows again", () => {
		const feed = feedOf({ ...EMPTY, logs: fullLogs() });
		const pane = createFeedPane(feed);

		pane.scrolled("logs", "held");
		feed.send({ type: "log", ...line("new") });
		feed.send({ type: "log", ...line("newer") });

		expect(pane.lines("logs")).toHaveLength(FEED_SIZE + 3);
		expect(pane.lines("logs").slice(-3)).toEqual([
			{ number: FEED_SIZE - 0.5, text: "New records", level: "log" },
			{ number: FEED_SIZE, text: `${CLOCK}  new`, level: "log" },
			{ number: FEED_SIZE + 1, text: `${CLOCK}  newer`, level: "log" },
		]);

		pane.scrolled("logs", "follows");
		expect(texts(pane.lines("logs")).slice(-2)).toEqual(["new", "newer"]);
		expect(pane.lines("logs")).toHaveLength(FEED_SIZE);
	});

	test("reads the page before the oldest line at the list's top, and puts it above, numbered down", async () => {
		const feed = feedOf({ ...EMPTY, logs: fullLogs() }, { ok: true, page: { entries: [line("998", "info", 998), line("999", "info", 999)], more: true } });
		const pane = createFeedPane(feed);
		const changes: string[] = [];

		pane.onChange((change) => changes.push(change));
		pane.scrolled("logs", "oldest");
		pane.scrolled("logs", "oldest");

		await vi.waitFor(() => expect(changes).toEqual(["changed"]));
		expect(feed.page).toHaveBeenCalledExactlyOnceWith({ list: "logs", cursor: { file: "a.log", offset: 1000 }, count: FEED_SIZE });
		expect(pane.lines("logs").slice(0, 3).map(({ number, text }) => [number, text.replace(`${CLOCK}  `, "")])).toEqual([[-2, "998"], [-1, "999"], [0, "1000"]]);
	});

	test("says at the list's top why a page didn't load", async () => {
		const feed = feedOf({ ...EMPTY, logs: fullLogs() }, { ok: false, errors: ["The file is gone", "Try again"] });
		const pane = createFeedPane(feed);

		pane.scrolled("logs", "oldest");

		await vi.waitFor(() => expect(pane.lines("logs")[0]).toEqual({ number: -0.5, text: "Can't load older records: The file is gone. Try again", level: "error" }));
	});

	test("reads no page for a list that holds the whole game", () => {
		const feed = feedOf({ ...EMPTY, logs: [line("one", "info", 0)] });

		createFeedPane(feed).scrolled("logs", "oldest");

		expect(feed.page).not.toHaveBeenCalled();
	});

	test("numbers each list's lines one after another, whichever lists the records between them go to", () => {
		const feed = feedOf();
		const pane = createFeedPane(feed);

		[action("Go"), line("Turn 3"), line("Turn 4"), action("Stop")].forEach((entry) => feed.send({ type: "log", ...entry }));

		expect(pane.lines("actions").map(({ number }) => number)).toEqual([0, 1]);
		expect(pane.lines("logs").map(({ number }) => number)).toEqual([0, 1]);
	});

	test("replaces the lists on a feed event, as when a game loads, and stops telling a listener that stopped", () => {
		const feed = feedOf({ ...EMPTY, logs: [line("old")] });
		const pane = createFeedPane(feed);
		const changes: string[] = [];
		const stop = pane.onChange((change) => changes.push(change));

		feed.send({ type: "feed", ...EMPTY, actions: [action("Go")] });
		stop();
		feed.send({ type: "log", ...line("unseen") });

		expect(pane.lines("logs").map(({ text }) => text)).toEqual([`${CLOCK}  unseen`]);
		expect(pane.lines("actions")).toEqual([{ number: 0, text: `${CLOCK}  Dido  End turn  Go`, level: "log" }]);
		expect(changes).toEqual(["replaced"]);
	});
});
