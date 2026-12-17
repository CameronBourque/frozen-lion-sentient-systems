// Tests for control/feed.ts.

import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { type Feed, type FeedEvent, createFeed } from "../../src/control/feed.js";
import { FEED_LIST_NAMES, FEED_LISTS, FEED_SIZE, type FeedEntry, type FeedListName, type FeedPage, type RecordCursor } from "../../src/control/views/feed-lists.js";
import { Logger } from "../../src/log.js";
import { LOG_EVENTS } from "../../src/log-events.js";

let logger: Logger;

beforeEach(() => {
	logger = new Logger("debug", "", { print: () => {} });
});

const events = (entries: FeedEntry[]): string[] => entries.map(({ record }) => record.event);

test("each list's level is the level its events are written at", () => {
	for (const name of FEED_LIST_NAMES) {
		for (const event of FEED_LISTS[name].events) {
			expect(LOG_EVENTS[event].level).toBe(FEED_LISTS[name].level);
		}
	}
});

describe("createFeed", () => {
	test("keeps the agent actions and notes apart from the other records, oldest first", () => {
		const feed = createFeed(logger);

		logger.info("connected", "Connected");
		logger.decision("action", "end_turn: done");
		logger.decision("plan", "update_plan: Take the coast.");
		logger.decision("read", "Read the state");
		logger.decision("journal", "add_journal_entry: Met Rome.");
		logger.decision("decision", "record_decision: Settle the coast.");
		logger.decision("decision_result", "record_result: The city grew.");

		const { actions, notes, logs } = feed.lists();

		expect(events(actions)).toEqual(["action"]);
		expect(events(notes)).toEqual(["plan", "journal", "decision", "decision_result"]);
		expect(events(logs)).toEqual(["connected", "read"]);
	});

	test("keeps only the newest records of each list", () => {
		const feed = createFeed(logger, 2);

		["first", "second", "third"].forEach((msg) => logger.info("line", msg));
		logger.decision("action", "only action");

		expect(feed.lists().logs.map(({ record }) => record.msg)).toEqual(["second", "third"]);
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

		expect(sent).toEqual([{ type: "log", record: expect.objectContaining({ event: "slow", level: "warn" }) as unknown, cursor: undefined }]);
	});

	test("empties every list for a game that loads, and sends the empty lists", () => {
		const feed = createFeed(logger);
		const sent: FeedEvent[] = [];

		logger.info("line", "Before the load");
		logger.decision("action", "end_turn: done");
		logger.decision("plan", "update_plan: Take the coast.");
		feed.listen((event) => sent.push(event));
		feed.startGame();
		logger.info("load_ready", "The game is loading");

		expect(sent.map(({ type }) => type)).toEqual(["feed", "log"]);
		expect(sent[0]).toEqual({ type: "feed", actions: [], notes: [], logs: [] });
		expect(feed.lists()).toEqual({ actions: [], notes: [], logs: [expect.objectContaining({ record: expect.objectContaining({ event: "load_ready" }) as unknown })] });
	});

	describe("with log files", () => {
		let folder: string;

		beforeEach(() => {
			folder = fs.mkdtempSync(path.join(os.tmpdir(), "sentient-systems-"));
		});

		afterEach(() => {
			logger.closeFile();
			fs.rmSync(folder, { recursive: true, force: true });
		});

		const open = (name: string): void => logger.openFile(path.join(folder, name));

		test("gives each record its cursor, in its list and in its event", () => {
			const feed = createFeed(logger);
			const sent: FeedEvent[] = [];

			feed.listen((event) => sent.push(event));
			open("game.log");
			logger.decision("action", "end_turn: done");

			const cursor = { file: "game.log", offset: 0 };

			expect(feed.lists().actions).toEqual([{ record: expect.objectContaining({ event: "action" }) as unknown, cursor }]);
			expect(sent).toEqual([{ type: "log", record: expect.objectContaining({ event: "action" }) as unknown, cursor }]);
		});

		// The cursor of the newest record in a list.
		const newest = (feed: Feed, list: FeedListName): RecordCursor => feed.lists()[list].at(-1)!.cursor!;

		async function pageOf(feed: Feed, list: FeedListName, cursor: RecordCursor, count = FEED_SIZE): Promise<{ msgs: string[]; files: string[]; more: boolean }> {
			const result = await feed.page({ list, cursor, count });

			if (!result.ok) {
				throw new Error(result.errors.join(", "));
			}

			const { entries, more } = result.page;

			return { msgs: entries.map(({ record }) => record.msg), files: entries.map(({ cursor: found }) => found!.file), more };
		}

		test("pages back through the game's files, oldest first, in the list asked for", async () => {
			const feed = createFeed(logger);

			open("game.log");
			logger.info("line", "One");
			logger.decision("action", "end_turn: done");
			logger.decision("plan", "update_plan: Take the coast.");
			logger.info("line", "Two");
			open("menu.log");
			logger.info("line", "Three");

			expect(await pageOf(feed, "logs", newest(feed, "logs"))).toEqual({ msgs: ["One", "Two"], files: ["game.log", "game.log"], more: false });
			expect((await pageOf(feed, "actions", newest(feed, "logs"))).msgs).toEqual(["end_turn: done"]);
			expect((await pageOf(feed, "notes", newest(feed, "logs"))).msgs).toEqual(["update_plan: Take the coast."]);
		});

		test("gives at most count records, and says whether older ones are left", async () => {
			const feed = createFeed(logger);

			open("game.log");
			["One", "Two", "Three", "Four"].forEach((msg) => logger.info("line", msg));

			const first = await feed.page({ list: "logs", cursor: newest(feed, "logs"), count: 2 });

			expect(first).toMatchObject({ ok: true, page: { more: true } });

			const { entries } = (first as { page: FeedPage }).page;

			expect(entries.map(({ record }) => record.msg)).toEqual(["Two", "Three"]);
			expect(await pageOf(feed, "logs", entries[0].cursor!, 2)).toEqual({ msgs: ["One"], files: ["game.log"], more: false });
		});

		test("stops at the game that loaded, and refuses a cursor from before it", async () => {
			const feed = createFeed(logger);

			open("old.log");
			logger.info("line", "Old game");
			open("new.log");
			feed.startGame();
			logger.info("load_ready", "The game is loading");
			logger.info("line", "New game");

			expect(await pageOf(feed, "logs", newest(feed, "logs"))).toEqual({ msgs: ["The game is loading"], files: ["new.log"], more: false });
			expect(await feed.page({ list: "logs", cursor: { file: "old.log", offset: 0 }, count: 1 })).toEqual({ ok: false, errors: ["The log file old.log doesn't hold the current game's records"] });
		});

		test("stops after a record that no file holds", async () => {
			const feed = createFeed(logger);

			open("game.log");
			logger.info("line", "Before the gap");
			logger.closeFile();
			logger.info("line", "In no file");
			open("menu.log");
			logger.info("line", "After the gap");
			logger.info("line", "Newest");

			expect(await pageOf(feed, "logs", newest(feed, "logs"))).toEqual({ msgs: ["After the gap"], files: ["menu.log"], more: false });
			expect((await feed.page({ list: "logs", cursor: { file: "game.log", offset: 0 }, count: 1 })).ok).toBe(false);
		});
	});
});
