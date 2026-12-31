// Tests: docs/design/core/bridge/connect-and-load.md

import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { type Feed, createFeed } from "../src/control/feed.js";
import { readLine } from "../src/events.js";
import type { GameClient } from "../src/game/client.js";
import { onLoadEvent } from "../src/game-load.js";
import { Logger } from "../src/log.js";
import { Tag } from "../src/tuner/framing.js";
import { type FakeGame, startGame } from "./tuner/fake-game.js";

describe("onLoadEvent", () => {
	let game: FakeGame;
	let client: GameClient;
	let folder: string;
	let logger: Logger;
	let feed: Feed;
	let files: number;

	beforeEach(async () => {
		({ game, client } = await startGame());
		folder = fs.mkdtempSync(path.join(os.tmpdir(), "sentient-systems-"));
		logger = new Logger("debug", "");
		feed = createFeed(logger);
		files = 0;
		vi.spyOn(console, "log").mockImplementation(() => {});
	});

	afterEach(() => {
		vi.restoreAllMocks();
		logger.closeFile();
		fs.rmSync(folder, { recursive: true, force: true });
	});

	// Each new log file gets the next number.
	function read(line: string): void {
		readLine(line, logger, { chooseLogFile: (event) => onLoadEvent(event, { client, logger, feed, newLogFile: () => path.join(folder, `${++files}.log`) }) });
	}

	function events(file: string): unknown[] {
		return fs.readFileSync(path.join(folder, file), "utf8").split("\n").filter((line) => line !== "").map((line) => (JSON.parse(line) as { event: string }).event);
	}

	function sent(tag: number): number {
		return game.received.filter((frame) => frame.tag === tag).length;
	}

	test("starts a new log file on LOAD_READY, with that line first", () => {
		logger.openFile(path.join(folder, "old.log"));
		read("SentientSystemsCore_UI: [SENTIENTSYSTEMS] CORE_LOADED SentientSystemsCore_UI");
		read("SentientSystemsCore_UI: [SENTIENTSYSTEMS] LOAD_READY new");
		read("SentientSystemsCore_UI: [SENTIENTSYSTEMS] GAME_READY 1");

		expect(events("old.log")).toEqual(["core_loaded"]);
		expect(events("1.log")).toEqual(["load_ready", "game_ready"]);
	});

	test("starts a file for each load", () => {
		read("[SENTIENTSYSTEMS] LOAD_READY new");
		read("[SENTIENTSYSTEMS] LOAD_READY new");

		expect(events("1.log")).toEqual(["load_ready"]);
		expect(events("2.log")).toEqual(["load_ready"]);
	});

	test("starts the feed over on LOAD_READY, with that line first, and keeps it on GAME_EXIT", async () => {
		const feedEvents = (): string[] => feed.lists().logs.map(({ record }) => record.event);

		// The records that a page before the newest record reads back.
		const pageEvents = async (): Promise<string[]> => {
			const result = await feed.page({ list: "logs", cursor: feed.lists().logs.at(-1)!.cursor!, count: 10 });

			return result.ok ? result.page.entries.map(({ record }) => record.event) : result.errors;
		};

		read("[SENTIENTSYSTEMS] CORE_LOADED SentientSystemsCore_UI");
		read("[SENTIENTSYSTEMS] LOAD_READY new");
		read("[SENTIENTSYSTEMS] GAME_READY 1");
		read("[SENTIENTSYSTEMS] GAME_EXIT 12");

		expect(feedEvents()).toEqual(["load_ready", "game_ready", "game_exit"]);
		// The exit line is in the main menu's file, before it the game's.
		expect(await pageEvents()).toEqual(["load_ready", "game_ready"]);

		read("[SENTIENTSYSTEMS] LOAD_READY new");

		expect(feedEvents()).toEqual(["load_ready"]);
		expect(await pageEvents()).toEqual([]);
	});

	test("lists the states again on the next command after GAME_READY", async () => {
		await client.lines("print", [1]);

		// Like a load that moved the core state while the socket stayed up.
		game.states = [{ index: 0, name: "Main State" }, { index: 131, name: "SentientSystemsCore_UI" }];
		read("[SENTIENTSYSTEMS] GAME_READY 1");
		await client.lines("print", [1]);

		expect(game.commands.map(({ stateIndex }) => stateIndex)).toEqual([130, 131]);
		expect(sent(Tag.StateList)).toBe(2);
	});

	test("ends the game's log file on GAME_EXIT, and starts the main menu's file with that line", () => {
		read("[SENTIENTSYSTEMS] LOAD_READY new");
		read("[SENTIENTSYSTEMS] GAME_READY 1");
		read("[SENTIENTSYSTEMS] GAME_EXIT 12");
		read("[SENTIENTSYSTEMS] LOAD_READY new");

		expect(events("1.log")).toEqual(["load_ready", "game_ready"]);
		expect(events("2.log")).toEqual(["game_exit"]);
		expect(events("3.log")).toEqual(["load_ready"]);
	});

	test("lists the states again on the next command after GAME_EXIT", async () => {
		await client.lines("print", [1]);
		read("[SENTIENTSYSTEMS] GAME_EXIT 12");

		// The main menu's states, with no core state.
		game.states = [{ index: 0, name: "Main State" }, { index: 24, name: "MainMenu" }];
		await client.menu.coreModOn();

		expect(game.commands.map(({ stateIndex }) => stateIndex)).toEqual([130, 24]);
		expect(sent(Tag.StateList)).toBe(2);
	});

	test("does nothing for other events", async () => {
		await client.lines("print", [1]);
		read("[SENTIENTSYSTEMS] AGENT_TURN 0");
		await client.lines("print", [1]);

		expect(files).toBe(0);
		expect(sent(Tag.StateList)).toBe(1);
	});
});
