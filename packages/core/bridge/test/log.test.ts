// Tests: docs/design/core/bridge/logs.md

import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, type MockInstance, test, vi } from "vitest";
import { logFilePath, Logger, type LogRecord, type RecordPlace } from "../src/log.js";
import type { LogLevel } from "../src/log-levels.js";

afterEach(() => {
	vi.restoreAllMocks();
	vi.useRealTimers();
});

describe("logFilePath", () => {
	const config = path.resolve("/games/bridge/sentient-systems.yaml");

	test("names the file by the local date and time, in a logs folder next to the config file", () => {
		expect(logFilePath(config, new Date(2026, 9, 23, 18, 19, 11))).toBe(path.resolve("/games/bridge/logs/2026-10-23-181911.log"));
	});

	test("pads each part to two digits", () => {
		expect(logFilePath(config, new Date(2026, 0, 2, 3, 4, 5))).toBe(path.resolve("/games/bridge/logs/2026-01-02-030405.log"));
	});
});

describe("Logger", () => {
	function spyAll() {
		return {
			error: vi.spyOn(console, "error").mockImplementation(() => {}),
			warn: vi.spyOn(console, "warn").mockImplementation(() => {}),
			log: vi.spyOn(console, "log").mockImplementation(() => {}),
		};
	}

	// The message of the one printed line, after the time and its two spaces.
	function printedMessage(print: MockInstance<typeof console.log>): string {
		expect(print).toHaveBeenCalledOnce();

		return String(print.mock.calls[0][0]).split("  ")[1];
	}

	test("prints errors to stderr, warnings to stderr, and the rest to stdout", () => {
		const print = spyAll();
		const logger = new Logger("debug");

		vi.useFakeTimers({ now: new Date(2026, 9, 22, 14, 5, 9) });
		logger.error("core_error", "boom");
		logger.warn("bad_line", "bad");
		logger.info("connected", "connected");
		logger.decision("move", "moved");
		logger.debug("prompt", "prompt");

		expect(print.error.mock.calls).toEqual([["2:05:09 PM  error: boom"]]);
		expect(print.warn.mock.calls).toEqual([["2:05:09 PM  warning: bad"]]);
		expect(print.log.mock.calls).toEqual([["2:05:09 PM  connected"], ["2:05:09 PM  moved"], ["2:05:09 PM  prompt"]]);
	});

	test("prints through the console output it is given, so a menu can hold the lines", () => {
		const print = vi.fn();

		vi.useFakeTimers({ now: new Date(2026, 9, 22, 14, 5, 9) });
		new Logger("info", "", { print }).warn("bad_line", "bad");

		expect(print.mock.calls).toEqual([["2:05:09 PM  warning: bad", "warn"]]);
	});

	test("marks a morning time with AM, and leaves the fields out", () => {
		const print = spyAll();

		vi.useFakeTimers({ now: new Date(2026, 9, 22, 9, 0, 0) });
		new Logger().info("turn", "Player 0's turn started", { playerId: 0 });

		expect(print.log.mock.calls).toEqual([["9:00:00 AM  Player 0's turn started"]]);
	});

	test.each<{ logger: LogLevel; record: LogLevel; writes: boolean }>([
		{ logger: "error", record: "error", writes: true },
		{ logger: "error", record: "warn", writes: false },
		{ logger: "warn", record: "error", writes: true },
		{ logger: "warn", record: "info", writes: false },
		{ logger: "info", record: "decisions", writes: false },
		{ logger: "decisions", record: "info", writes: true },
		{ logger: "decisions", record: "debug", writes: false },
		{ logger: "debug", record: "debug", writes: true },
	])("a $logger logger writes a $record record: $writes", ({ logger, record, writes }) => {
		const print = spyAll();

		new Logger(logger).log(record, "x", "y");

		expect(print.error.mock.calls.length + print.warn.mock.calls.length + print.log.mock.calls.length).toBe(writes ? 1 : 0);
	});

	test("starts at the decisions level", () => {
		const print = spyAll();
		const logger = new Logger();

		logger.decision("move", "moved");
		logger.debug("prompt", "prompt");

		expect(logger.level).toBe("decisions");
		expect(print.log).toHaveBeenCalledOnce();
	});

	test("at the warn level, prints only warnings and errors", () => {
		const print = spyAll();
		const logger = new Logger("warn");

		logger.error("core_error", "boom");
		logger.warn("bad_line", "bad");
		logger.info("connected", "connected");

		expect(print.error).toHaveBeenCalledOnce();
		expect(print.warn).toHaveBeenCalledOnce();
		expect(print.log).not.toHaveBeenCalled();
	});

	test("logs at a level given at run time", () => {
		const print = spyAll();
		const logger = new Logger("info");

		logger.log("error", "core_error", "boom");
		logger.log("debug", "prompt", "prompt");

		expect(print.error).toHaveBeenCalledWith(expect.stringMatching(/ {2}error: boom$/));
		expect(print.log).not.toHaveBeenCalled();
	});

	test("hides the home folder it was given", () => {
		const print = spyAll();

		new Logger("info", String.raw`C:\Users\me`).info("config_loaded", String.raw`Read C:\Users\me\a.yaml`);

		expect(print.log).toHaveBeenCalledWith(expect.stringMatching(/ {2}Read ~\\a\.yaml$/));
	});

	test.each([
		["each copy in a string", String.raw`C:\Users\me\a and C:\Users\me\b`, String.raw`~\a and ~\b`],
		["in any case, as Windows paths are", String.raw`c:\users\ME\a`, String.raw`~\a`],
		["alone", String.raw`C:\Users\me`, "~"],
		["with a forward slash after it", String.raw`C:\Users\me` + "/a", "~/a"],
		["but not a folder whose name starts with the home folder's name", String.raw`C:\Users\me2\a`, String.raw`C:\Users\me2\a`],
	])("hides the home folder %s", (_name, msg, shown) => {
		const print = spyAll();

		new Logger("info", String.raw`C:\Users\me`).info("x", msg);

		expect(printedMessage(print.log)).toBe(shown);
	});

	test("reads the home folder's dots as dots", () => {
		const print = spyAll();

		new Logger("info", String.raw`C:\Users\a.b`).info("x", String.raw`C:\Users\axb\a`);

		expect(printedMessage(print.log)).toBe(String.raw`C:\Users\axb\a`);
	});

	test("hides nothing when there is no home folder", () => {
		const print = spyAll();

		new Logger("info", "").info("x", String.raw`C:\Users\me\a`);

		expect(printedMessage(print.log)).toBe(String.raw`C:\Users\me\a`);
	});

	test("hides the user's home folder by default", () => {
		const print = spyAll();

		new Logger().info("config_loaded", `Read ${path.join(os.homedir(), "a.yaml")}`);

		expect(print.log).toHaveBeenCalledWith(expect.stringMatching(/ {2}Read ~[\\/]a\.yaml$/));
	});

	test("uses a level set after it was made", () => {
		const print = spyAll();
		const logger = new Logger();

		logger.level = "error";
		logger.info("connected", "connected");

		expect(print.log).not.toHaveBeenCalled();
	});

	test("passes each record it writes to its record listeners, with the home folder hidden", () => {
		spyAll();

		const logger = new Logger("info", String.raw`C:\Users\me`);
		const records: LogRecord[] = [];

		logger.onRecord((record) => records.push(record));
		logger.info("config_loaded", String.raw`Read C:\Users\me\a.yaml`, { path: String.raw`C:\Users\me\a.yaml` });
		logger.debug("prompt", "Not written at the info level");

		expect(records).toEqual([{ time: expect.any(String) as string, level: "info", event: "config_loaded", msg: String.raw`Read ~\a.yaml`, path: String.raw`~\a.yaml` }]);
	});

	test("stops passing records to a listener once it is removed", () => {
		spyAll();

		const logger = new Logger("info");
		const listener = vi.fn();

		logger.onRecord(listener)();
		logger.info("connected", "connected");

		expect(listener).not.toHaveBeenCalled();
	});
});

describe("Logger files", () => {
	let folder: string;
	let logger: Logger;
	let warned: MockInstance<typeof console.warn>;

	beforeEach(() => {
		folder = fs.mkdtempSync(path.join(os.tmpdir(), "sentient-systems-"));
		// No home folder, so temp paths stay whole in the messages.
		logger = new Logger("debug", "");
		vi.spyOn(console, "log").mockImplementation(() => {});
		vi.spyOn(console, "error").mockImplementation(() => {});
		warned = vi.spyOn(console, "warn").mockImplementation(() => {});
	});

	afterEach(() => {
		logger.closeFile();
		fs.rmSync(folder, { recursive: true, force: true });
	});

	function records(file: string): unknown[] {
		return fs.readFileSync(file, "utf8").split("\n").filter((line) => line !== "").map((line): unknown => JSON.parse(line));
	}

	test("writes each record as one JSON line", () => {
		const file = path.join(folder, "game.log");

		vi.useFakeTimers({ now: new Date(Date.UTC(2026, 9, 23, 23, 19, 11)) });
		logger.openFile(file);
		logger.info("turn", "Player 0's turn started", { playerId: 0 });
		logger.warn("bad_line", "bad");

		expect(fs.readFileSync(file, "utf8")).toBe([
			"{\"time\":\"2026-10-23T23:19:11.000Z\",\"level\":\"info\",\"event\":\"turn\",\"msg\":\"Player 0's turn started\",\"playerId\":0}",
			"{\"time\":\"2026-10-23T23:19:11.000Z\",\"level\":\"warn\",\"event\":\"bad_line\",\"msg\":\"bad\"}",
			"",
		].join("\n"));
	});

	test("hides the home folder in the message and in each string field", () => {
		const file = path.join(folder, "game.log");
		const home = new Logger("info", String.raw`C:\Users\me`);

		home.openFile(file);
		home.info("config_loaded", String.raw`Read the config file C:\Users\me\tmp\a.yaml`, { path: String.raw`C:\Users\me\tmp\a.yaml`, count: 2 });
		home.closeFile();

		expect(records(file)).toMatchObject([{ msg: String.raw`Read the config file ~\tmp\a.yaml`, path: String.raw`~\tmp\a.yaml`, count: 2 }]);
	});

	test("writes only the records the level writes to the console", () => {
		const file = path.join(folder, "game.log");

		logger.level = "warn";
		logger.openFile(file);
		logger.info("connected", "connected");
		logger.error("core_error", "boom");

		expect(records(file)).toMatchObject([{ level: "error" }]);
	});

	test("makes the file's folder", () => {
		const file = path.join(folder, "logs", "game.log");

		logger.openFile(file);
		logger.info("connected", "connected");

		expect(records(file)).toHaveLength(1);
	});

	test("adds to a file that exists", () => {
		const file = path.join(folder, "game.log");

		fs.writeFileSync(file, "{\"msg\":\"before\"}\n");
		logger.openFile(file);
		logger.info("connected", "connected");

		expect(records(file)).toMatchObject([{ msg: "before" }, { msg: "connected" }]);
	});

	test("writes to the new file after a second openFile", () => {
		const first = path.join(folder, "first.log");
		const second = path.join(folder, "second.log");

		logger.openFile(first);
		logger.info("connected", "one");
		logger.openFile(second);
		logger.info("connected", "two");

		expect(records(first)).toMatchObject([{ msg: "one" }]);
		expect(records(second)).toMatchObject([{ msg: "two" }]);
	});

	test("warns and keeps logging to the console when the file can't be opened", () => {
		// A file in place of the log file's folder, so making the folder fails.
		const file = path.join(folder, "logs", "game.log");

		fs.writeFileSync(path.join(folder, "logs"), "");
		logger.openFile(file);
		logger.info("connected", "connected");

		expect(warned).toHaveBeenCalledOnce();
		expect(String(warned.mock.calls[0][0])).toContain(`warning: Can't write the log file ${file}, so the bridge logs to the console only: `);
		expect(console.log).toHaveBeenCalledWith(expect.stringMatching(/ {2}connected$/));
	});

	test("warns once and stops writing the file when a write fails", () => {
		const file = path.join(folder, "game.log");

		logger.openFile(file);
		vi.spyOn(fs, "writeSync").mockImplementationOnce(() => {
			throw new Error("disk full");
		});
		logger.info("connected", "one");
		logger.info("connected", "two");

		expect(warned).toHaveBeenCalledOnce();
		expect(String(warned.mock.calls[0][0])).toMatch(/: disk full$/);
		expect(fs.readFileSync(file, "utf8")).toBe("");
		expect(console.log).toHaveBeenCalledTimes(2);
	});

	function places(): (RecordPlace | undefined)[] {
		const found: (RecordPlace | undefined)[] = [];

		logger.onRecord((_record, place) => found.push(place));

		return found;
	}

	test("gives each record its file and the byte offset of its line", () => {
		const file = path.join(folder, "game.log");
		const found = places();

		fs.writeFileSync(file, "{\"msg\":\"before\"}\n");
		logger.openFile(file);
		logger.info("place", "Zürich");
		logger.info("place", "Bern");

		const text = fs.readFileSync(file);

		expect(found.map((place) => place?.path)).toEqual([file, file]);
		found.forEach((place, index) => {
			const line = text.subarray(place!.offset).toString("utf8").split("\n")[0];

			expect(JSON.parse(line)).toMatchObject({ msg: ["Zürich", "Bern"][index] });
		});
	});

	test("starts the offsets again in a new file", () => {
		const found = places();
		const first = path.join(folder, "first.log");
		const second = path.join(folder, "second.log");

		logger.openFile(first);
		logger.info("connected", "one");
		logger.openFile(second);
		logger.info("connected", "two");

		expect(found).toEqual([{ path: first, offset: 0 }, { path: second, offset: 0 }]);
	});

	test("gives no place while no file is open, or for a record it couldn't write", () => {
		const found = places();

		logger.info("connected", "No file yet");
		logger.openFile(path.join(folder, "game.log"));
		vi.spyOn(fs, "writeSync").mockImplementationOnce(() => {
			throw new Error("disk full");
		});
		logger.info("connected", "Not written");

		// The warning about the failed write comes before the record itself.
		expect(found).toEqual([undefined, undefined, undefined]);
	});

	test("closes with no file open", () => {
		expect(() => logger.closeFile()).not.toThrow();
	});
});
