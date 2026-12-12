// Tests for control/feed.ts.

import { beforeEach, describe, expect, test } from "vitest";
import { type FeedEvent, createFeed } from "../../src/control/feed.js";
import { Logger } from "../../src/log.js";

let logger: Logger;

beforeEach(() => {
	logger = new Logger("debug", "", { print: () => {} });
});

const events = (records: { event: string }[]): string[] => records.map(({ event }) => event);

describe("createFeed", () => {
	test("keeps the agent actions apart from the other records, oldest first", () => {
		const feed = createFeed(logger);

		logger.info("connected", "Connected");
		logger.decision("action", "end_turn: done");
		logger.decision("read", "Read the state");

		const { actions, logs } = feed.lists();

		expect(events(actions)).toEqual(["action"]);
		expect(events(logs)).toEqual(["connected", "read"]);
	});

	test("keeps only the newest records of each list", () => {
		const feed = createFeed(logger, 2);

		["first", "second", "third"].forEach((msg) => logger.info("line", msg));
		logger.decision("action", "only action");

		expect(feed.lists().logs.map(({ msg }) => msg)).toEqual(["second", "third"]);
		expect(feed.lists().actions).toHaveLength(1);
	});

	test("gives copies, so a later record doesn't change lists already given", () => {
		const feed = createFeed(logger);
		const before = feed.lists();

		logger.info("line", "Later");

		expect(before.logs).toEqual([]);
	});

	test("sends each record to its listeners, and stops when told", () => {
		const feed = createFeed(logger);
		const sent: FeedEvent[] = [];
		const stop = feed.listen((event) => sent.push(event));

		logger.warn("slow", "The game is slow");
		stop();
		logger.info("after", "After the stop");

		expect(sent).toEqual([{ type: "log", record: expect.objectContaining({ event: "slow", level: "warn" }) as unknown }]);
	});

	test("empties both lists for a game that loads, and sends the empty lists", () => {
		const feed = createFeed(logger);
		const sent: FeedEvent[] = [];

		logger.info("line", "Before the load");
		logger.decision("action", "end_turn: done");
		feed.listen((event) => sent.push(event));
		feed.startGame();
		logger.info("load_ready", "The game is loading");

		expect(sent.map(({ type }) => type)).toEqual(["feed", "log"]);
		expect(sent[0]).toEqual({ type: "feed", actions: [], logs: [] });
		expect(events(feed.lists().logs)).toEqual(["load_ready"]);
		expect(feed.lists().actions).toEqual([]);
	});
});
