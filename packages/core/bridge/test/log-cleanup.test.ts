// Tests: docs/design/core/bridge/log-cleanup.md

import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { readLine } from "../src/events.js";
import { Logger } from "../src/log.js";
import { createLogCleanup, type LogCleanup } from "../src/log-cleanup.js";
import { lines, logLine } from "./evaluation/game-lines.js";

const TURN = logLine("turn_ended", { player: 0, turn: 1 });
const UNSAVED = lines(logLine("checkpoint", { id: "a", before: [] }), TURN);
const SAVED = lines(logLine("checkpoint", { id: "b", before: [] }), TURN, logLine("checkpoint", { id: "c", before: ["b"] }));

describe("createLogCleanup", () => {
	let folder: string;
	let logger: Logger;
	let cleanup: LogCleanup;

	beforeEach(() => {
		folder = fs.mkdtempSync(path.join(os.tmpdir(), "log-cleanup-"));
		logger = new Logger("debug", "", { print: () => {} });
		cleanup = createLogCleanup(logger);
		write("saved.log", SAVED);
		write("unsaved.log", UNSAVED);
		logger.openFile(path.join(folder, "open.log"));
	});

	afterEach(() => {
		vi.restoreAllMocks();
		logger.closeFile();
		fs.rmSync(folder, { recursive: true, force: true, maxRetries: 3 });
	});

	function write(name: string, text = ""): void {
		fs.writeFileSync(path.join(folder, name), text);
	}

	function read(line: string): void {
		readLine(`[SENTIENTSYSTEMS] ${line}`, logger, { onEvent: cleanup.onEvent });
	}

	function startGame(): void {
		read("LOAD_READY new");
		read("GAME_READY 1");
		cleanup.onConnect();
	}

	function records(): Record<string, unknown>[] {
		return fs.readFileSync(path.join(folder, "open.log"), "utf8").trim().split("\n").map((line) => JSON.parse(line) as Record<string, unknown>);
	}

	test("deletes nothing before the connect after the load, so no line is lost", () => {
		read("LOAD_READY new");
		read("GAME_READY 1");

		expect(fs.existsSync(path.join(folder, "unsaved.log"))).toBe(true);
	});

	test("deletes only once for each new game", () => {
		startGame();
		write("unsaved.log", UNSAVED);
		cleanup.onConnect();

		expect(fs.existsSync(path.join(folder, "unsaved.log"))).toBe(true);
	});

	test("deletes nothing when a save loads before the connect", () => {
		read("LOAD_READY new");
		read("LOAD_READY saved");
		cleanup.onConnect();

		expect(fs.existsSync(path.join(folder, "unsaved.log"))).toBe(true);
	});

	test("deletes nothing on a connect with no load, as in the middle of a game", () => {
		cleanup.onConnect();

		expect(fs.existsSync(path.join(folder, "unsaved.log"))).toBe(true);
	});

	test("deletes the logs of unsaved play when a new game starts, and says how many", () => {
		write("menu.log", lines(JSON.stringify({ level: "info", event: "started" })));
		startGame();

		expect(fs.readdirSync(folder).sort()).toEqual(["open.log", "saved.log"]);
		expect(records()).toEqual([
			expect.objectContaining({ event: "load_ready" }),
			expect.objectContaining({ event: "game_ready" }),
			expect.objectContaining({ level: "info", event: "logs_deleted", msg: "Deleted 2 log files with no play that a save or a win kept", files: 2 }),
		]);
	});

	test("deletes a log's metrics and replay files, and keeps its reports", () => {
		["unsaved", "saved"].forEach((name) => ["metrics.jsonl", "replay.json", "evaluation.json", "evaluation.md"].forEach((ending) => write(`${name}.${ending}`)));
		startGame();

		expect(fs.readdirSync(folder).filter((name) => name.startsWith("unsaved"))).toEqual(["unsaved.evaluation.json", "unsaved.evaluation.md"]);
		expect(fs.readdirSync(folder).filter((name) => name.startsWith("saved"))).toHaveLength(5);
		expect(records().at(-1)).toMatchObject({ msg: "Deleted 1 log file with no play that a save or a win kept" });
	});

	test.each(["LOAD_READY saved", "LOAD_READY", "GAME_READY 1", "GAME_EXIT 3"])("deletes nothing after %s", (line) => {
		read(line);
		cleanup.onConnect();

		expect(fs.existsSync(path.join(folder, "unsaved.log"))).toBe(true);
	});

	test("deletes nothing when the bridge has no log file open", () => {
		logger.closeFile();
		startGame();

		expect(fs.existsSync(path.join(folder, "unsaved.log"))).toBe(true);
	});

	test("logs nothing when it has nothing to delete", () => {
		fs.rmSync(path.join(folder, "unsaved.log"));
		startGame();

		expect(records().map(({ event }) => event)).toEqual(["load_ready", "game_ready"]);
	});

	test("warns and deletes nothing when a log can't be read", () => {
		fs.mkdirSync(path.join(folder, "folder.log"));
		startGame();

		expect(fs.existsSync(path.join(folder, "unsaved.log"))).toBe(true);
		expect(records().at(-1)).toMatchObject({ level: "warn", event: "log_cleanup_failed", msg: expect.stringMatching(/^Deleted no logs: Can't tell/) as unknown });
	});

	test("warns about a log that can't be deleted, and deletes the others", () => {
		const remove = fs.rmSync;

		write("locked.log", lines(logLine("checkpoint", { id: "d", before: [] }), TURN));
		vi.spyOn(fs, "rmSync").mockImplementation((file, options) => {
			if (String(file).endsWith("locked.log")) {
				throw new Error("EBUSY");
			}

			remove(file, options);
		});
		startGame();

		expect(fs.readdirSync(folder).sort()).toEqual(["locked.log", "open.log", "saved.log"]);
		expect(records().slice(2)).toEqual([
			expect.objectContaining({ level: "warn", event: "log_cleanup_failed", reason: "EBUSY" }),
			expect.objectContaining({ event: "logs_deleted", files: 1 }),
		]);
	});
});
