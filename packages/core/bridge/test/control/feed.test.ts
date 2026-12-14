// Tests for control/feed.ts.

import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { type FeedEvent, createFeed } from "../../src/control/feed.js";
import type { FeedEntry } from "../../src/control/feed-lists.js";
import { Logger } from "../../src/log.js";

let logger: Logger;

beforeEach(() => {
	logger = new Logger("debug", "", { print: () => {} });
});

const events = (entries: FeedEntry[]): string[] => entries.map(({ record }) => record.event);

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

		test("names the files that hold the game's records, oldest first", () => {
			const feed = createFeed(logger);

			open("game.log");
			logger.info("line", "In the game");
			logger.info("line", "Also in the game");
			open("menu.log");
			logger.info("line", "In the main menu");

			expect(feed.files()).toEqual(["game.log", "menu.log"]);
		});

		test("names no files for a game that loads until its first record", () => {
			const feed = createFeed(logger);

			open("old.log");
			logger.info("line", "Old game");
			open("new.log");
			feed.startGame();

			expect(feed.files()).toEqual([]);

			logger.info("load_ready", "The game is loading");

			expect(feed.files()).toEqual(["new.log"]);
		});

		test("names only the files after a record that no file holds", () => {
			const feed = createFeed(logger);

			open("game.log");
			logger.info("line", "In the game");
			logger.closeFile();
			logger.info("line", "In no file");

			expect(feed.files()).toEqual([]);

			open("menu.log");
			logger.info("line", "In the main menu");

			expect(feed.files()).toEqual(["menu.log"]);
		});

		test("gives copies of the files", () => {
			const feed = createFeed(logger);
			const before = feed.files();

			open("game.log");
			logger.info("line", "In the game");

			expect(before).toEqual([]);
		});
	});
});
