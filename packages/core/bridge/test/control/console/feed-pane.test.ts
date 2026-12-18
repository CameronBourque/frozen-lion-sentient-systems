// Tests: docs/design/core/bridge-window/console/full-screen/feed-pane.md

import { describe, expect, test } from "vitest";
import { createFeedPane } from "../../../src/control/console/feed-pane.js";
import type { FeedEvent } from "../../../src/control/feed.js";
import type { FeedEntry, FeedLists } from "../../../src/control/views/feed-lists.js";
import type { LogRecord } from "../../../src/log.js";

const TIME = "2026-12-11T15:04:05.000Z";
const CLOCK = new Date(TIME).toLocaleTimeString("en-US");

const line = (msg: string, level: LogRecord["level"] = "info"): FeedEntry => ({ record: { time: TIME, level, event: "line", msg } });

const action = (reason: string, fields: Record<string, unknown> = {}): FeedEntry => ({ record: { time: TIME, level: "decisions", event: "action", msg: reason, tool: "end_turn", player: 0, reason, args: {}, ok: true, ...fields } });

const EMPTY: FeedLists = { actions: [], notes: [], logs: [] };

function feedOf(lists: FeedLists = EMPTY) {
	const listeners = new Set<(event: FeedEvent) => void>();

	return {
		lists: () => lists,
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

		expect(pane.lines("actions")).toEqual([{ number: 0, text: `${CLOCK}  End turn  Done`, level: "log" }]);
		expect(pane.lines("logs")).toEqual([
			{ number: 0, text: `${CLOCK}  Connected`, level: "log" },
			{ number: 1, text: `${CLOCK}  warning: Slow`, level: "warn" },
		]);
	});

	test("puts a detail and a failure under the text, and shows a failed row as an error", () => {
		const decision: FeedEntry = { record: { time: TIME, level: "decisions", event: "decision", msg: "", player: 0, decision: "Settle.", reason: "Fish.", ok: false, failure: "disk full" } };
		const pane = createFeedPane(feedOf({ ...EMPTY, notes: [decision] }));

		expect(pane.lines("notes")).toEqual([{ number: 0, text: `${CLOCK}  Decision  Settle.\n  Because: Fish.\n  Not saved: disk full`, level: "error" }]);
	});

	test("adds each record to its list, numbered on, keeps the newest, and tells its listeners", () => {
		const feed = feedOf();
		const pane = createFeedPane(feed, 2);
		const changes: string[] = [];

		pane.onChange((change) => changes.push(change));
		["one", "two", "three"].forEach((msg) => feed.send({ type: "log", ...line(msg) }));

		expect(pane.lines("logs").map(({ number, text }) => [number, text])).toEqual([[1, `${CLOCK}  two`], [2, `${CLOCK}  three`]]);
		expect(changes).toEqual(["added", "added", "added"]);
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
		expect(pane.lines("actions")).toEqual([{ number: 0, text: `${CLOCK}  End turn  Go`, level: "log" }]);
		expect(changes).toEqual(["replaced"]);
	});
});
