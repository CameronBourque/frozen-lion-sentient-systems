// Tests: docs/design/core/bridge/log-cleanup.md

import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { findUnsavedLogs } from "../src/unsaved-logs.js";
import { lines, logLine, metricsLine } from "./evaluation/game-lines.js";

const LOADED = JSON.stringify({ time: new Date(0).toISOString(), level: "info", event: "load_ready", msg: "A game has loaded" });
const TURN = logLine("turn_ended", { player: 0, turn: 1 });

let folder: string;

beforeEach(() => {
	folder = fs.mkdtempSync(path.join(os.tmpdir(), "log-cleanup-"));
});

afterEach(() => {
	fs.rmSync(folder, { recursive: true, force: true, maxRetries: 3 });
});

function write(name: string, ...log: string[]): void {
	fs.writeFileSync(path.join(folder, `${name}.log`), lines(...log));
}

function checkpoint(id: string, ...before: string[]): string {
	return logLine("checkpoint", { id, before });
}

function unsaved(): string[] {
	const found = findUnsavedLogs(folder);

	if (!found.ok) {
		throw new Error(found.error);
	}

	return found.files.map((file) => path.basename(file, ".log"));
}

describe("a log with checkpoint IDs of its own", () => {
	test("is unsaved when no save or win used them", () => {
		write("1", LOADED, checkpoint("a"), TURN);

		expect(unsaved()).toEqual(["1"]);
	});

	test("stays when a save used one, with unsaved turns after it", () => {
		write("1", LOADED, checkpoint("a"), TURN, checkpoint("b", "a"), TURN);

		expect(unsaved()).toEqual([]);
	});

	test("stays when a save used one before any turn ended", () => {
		write("1", LOADED, checkpoint("a"), checkpoint("b", "a"));

		expect(unsaved()).toEqual([]);
	});

	test("stays when the save is in the next file, after a restart of the bridge", () => {
		write("1", LOADED, checkpoint("a"), TURN);
		write("2", LOADED, checkpoint("a"), checkpoint("b", "a"));

		expect(unsaved()).toEqual([]);
	});

	test("is unsaved after a load, though it names the loaded save", () => {
		write("1", LOADED, checkpoint("a"), TURN, checkpoint("b", "a"));
		write("2", LOADED, checkpoint("c", "a"), TURN);

		expect(unsaved()).toEqual(["2"]);
	});

	test("is unsaved when it ends with the next game's first autosave", () => {
		write("1", LOADED, checkpoint("a"), TURN, checkpoint("next2", "next1"));

		expect(unsaved()).toEqual(["1"]);
	});
});

describe("a log that shows a save made while the bridge was off", () => {
	test("stays with the saved play, so the next cleanup keeps both", () => {
		write("1", LOADED, checkpoint("a"), TURN);
		write("2", LOADED, checkpoint("b", "a"), TURN);

		expect(unsaved()).toEqual([]);
	});

	test("is unsaved when an earlier log shows the same save", () => {
		write("1", LOADED, checkpoint("a"), TURN);
		write("2", LOADED, checkpoint("b", "a"), TURN);
		write("3", LOADED, checkpoint("c", "a"), TURN);

		expect(unsaved()).toEqual(["3"]);
	});
});

describe("a log with no checkpoint ID", () => {
	test("is unsaved with no play in it, as the main menu's is", () => {
		write("1", LOADED);
		write("2", LOADED, logLine("metrics_failed", { reason: "no game" }));

		expect(unsaved()).toEqual(["1", "2"]);
	});

	test.each([
		{ name: "a finished turn", record: TURN },
		{ name: "an action", record: logLine("action", { tool: "end_turn", player: 0, reason: "Done", args: {}, ok: true }) },
		{ name: "a model call", record: logLine("model_call", { provider: "anthropic", id: "claude-x", inputTokens: 1, cacheReadTokens: 0, cacheWriteTokens: 0, outputTokens: 1 }) },
	])("stays with $name in it", ({ record }) => {
		write("1", LOADED, record);

		expect(unsaved()).toEqual([]);
	});

	test("stays with a metrics file beside it", () => {
		write("1", LOADED);
		fs.writeFileSync(path.join(folder, "1.metrics.jsonl"), lines(metricsLine(1, 0, 5)));

		expect(unsaved()).toEqual([]);
	});
});

describe("a log that may not show a save", () => {
	test("stays when its level was too quiet for one", () => {
		write("1", JSON.stringify({ time: new Date(0).toISOString(), level: "warn", event: "option_off", msg: "It holds \"level\":\"info\" as text" }));
		write("2");

		expect(unsaved()).toEqual([]);
	});

	test("stays with a line that can't be read", () => {
		write("1", LOADED, checkpoint("a"), TURN, "{\"event\":\"check");

		expect(unsaved()).toEqual([]);
	});
});

test("names only log files", () => {
	write("1", LOADED);
	fs.writeFileSync(path.join(folder, "1.evaluation.json"), "{}");
	fs.writeFileSync(path.join(folder, "1.replay.json"), "{}");

	expect(unsaved()).toEqual(["1"]);
});

test("names no file when one can't be read, since it may show a save", () => {
	write("1", LOADED, checkpoint("a"), TURN);
	fs.mkdirSync(path.join(folder, "2.log"));

	expect(findUnsavedLogs(folder)).toEqual({ ok: false, error: expect.stringContaining(`Can't tell which logs in ${folder} hold unsaved play: `) as unknown });
});
