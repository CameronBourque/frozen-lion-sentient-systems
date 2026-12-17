// Tests of the session limits: docs/design/core/bridge-window/control/limits.md

import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { DEFAULT_LIMITS, type Limits, parseConfig } from "../../src/config.js";
import { type LimitChanges, limitsCalls, sessionLimits } from "../../src/control/limits.js";
import type { SessionStatus, SessionState } from "../../src/control/session-store.js";
import { settingsStore } from "../../src/settings.js";
import { configWithKeys } from "../model/fake-providers.js";
import { fakeLimits, fakeStore } from "./fake-store.js";

const CONFIG: Limits = { ...DEFAULT_LIMITS, tokensPerSession: 1000, costPerSession: 5 };

// The errors the config file gets for the same limits.
function configErrors(lines: string): string[] {
	const parsed = parseConfig(`schemaVersion: 2\nlimits:\n${lines}`);

	return parsed.ok ? [] : parsed.errors;
}

test("an override applies over the config value, and leaves the config alone", () => {
	const session = fakeLimits(CONFIG);

	expect(session.setLimits({ tokensPerSession: 50, costPerTurn: 0.5 }, { save: false })).toEqual({ ok: true });
	expect(session.limits()).toEqual({ ...CONFIG, tokensPerSession: 50, costPerTurn: 0.5 });
	expect(CONFIG).toEqual({ ...DEFAULT_LIMITS, tokensPerSession: 1000, costPerSession: 5 });
});

test("a later override keeps the earlier ones, and -1 sets no limit", () => {
	const session = fakeLimits(CONFIG);

	session.setLimits({ tokensPerTurn: 200 }, { save: false });
	session.setLimits({ costPerSession: -1 }, { save: false });

	expect(session.limits()).toMatchObject({ tokensPerTurn: 200, costPerSession: -1, tokensPerSession: 1000 });
});

test("a refused value gets the config file's message, and sets none of the change", () => {
	const session = fakeLimits(CONFIG);
	const result = session.setLimits({ tokensPerTurn: 1.5, costPerSession: 2 }, { save: false });

	expect(result).toEqual({ ok: false, errors: configErrors("  tokensPerTurn: 1.5") });
	expect(result).toEqual({ ok: false, errors: [expect.stringMatching(/^limits\.tokensPerTurn: Write -1 for no limit/) as unknown] });
	expect(session.limits()).toEqual(CONFIG);
});

test("refuses every bad value at once, and a limit it doesn't set", () => {
	const session = fakeLimits(CONFIG);
	const changes = { costPerTurn: 0, tokensPerSession: -2, turnMinutes: 1 } as LimitChanges;

	const errors = ["limits.costPerTurn: Write -1 for no limit, or a dollar amount above 0, with no quotes", "limits.tokensPerSession: Write -1 for no limit, or a whole number above 0, with no quotes", "limits.turnMinutes: Unknown field"];

	expect(session.setLimits(changes, { save: false })).toEqual({ ok: false, errors });
	expect(session.limits()).toEqual(CONFIG);
});

test("useConfigValue removes an override, and leaves the others", () => {
	const session = fakeLimits(CONFIG);

	session.setLimits({ tokensPerSession: 50, costPerSession: 1 }, { save: false });
	session.useConfigValue("tokensPerSession");
	session.useConfigValue("tokensPerTurn");

	expect(session.limits()).toEqual({ ...CONFIG, costPerSession: 1 });
});

// Plays turns and spends tokens, as the agent loop does.
function play(session: ReturnType<typeof sessionLimits>, turns: number, tokens = 0): (string | undefined)[] {
	session.spend.tokens += tokens;

	return Array.from({ length: turns }, () => session.turnEnded());
}

test("a turn count set before turns are played stops at it, and counts across runs", () => {
	const session = fakeLimits(DEFAULT_LIMITS);

	session.setLimits({ turnsPerSession: 3 }, { save: false });

	expect(play(session, 2)).toEqual([undefined, undefined]);
	expect(session.reached()).toBeUndefined();
	expect(play(session, 1)).toEqual(["The session played its turn count of 3"]);
	expect(session.reached()).toBe("The session played its turn count of 3");
});

test("a turn count set after turns are played counts from then", () => {
	const session = fakeLimits(DEFAULT_LIMITS);

	play(session, 5);
	session.setLimits({ turnsPerSession: 3 }, { save: false });

	expect(session.status()).toMatchObject({ values: { turnsPerSession: 8 }, counted: { turnsPerSession: 5 } });
	expect(play(session, 3)).toEqual([undefined, undefined, "The session played its turn count of 8"]);
});

test("a spending limit counts from the launch, and one set later from then", () => {
	const session = fakeLimits(CONFIG);

	play(session, 0, 1000);

	expect(session.reached()).toBe("The session reached its token limit of 1000");

	session.setLimits({ tokensPerSession: 300, tokensPerTurn: 50 }, { save: false });

	expect(session.limits()).toMatchObject({ tokensPerSession: 1300, tokensPerTurn: 50 });
	expect(session.status()).toMatchObject({ values: { tokensPerSession: 1300, tokensPerTurn: 50 }, counted: { tokensPerSession: 1000 } });
	expect(session.reached()).toBeUndefined();
});

test("useConfigValue counts the config value from then", () => {
	const session = fakeLimits(CONFIG);

	session.setLimits({ costPerSession: 1 }, { save: false });
	session.spend.cost += 2;
	session.useConfigValue("costPerSession");
	session.useConfigValue("turnsPerSession");

	expect(session.limits().costPerSession).toBe(7);
	expect(session.status()).toMatchObject({ values: { turnsPerSession: -1, costPerSession: 7 }, overrides: [] });
	expect(session.reached()).toBeUndefined();
});

test("names a reached cost limit", () => {
	const session = fakeLimits(CONFIG);

	session.spend.cost += 5;

	expect(session.reached()).toBe("The session reached its cost limit of $5");
});

test("a turn limit from the config file counts from the launch, with no override", () => {
	const session = fakeLimits({ ...DEFAULT_LIMITS, turnsPerSession: 2 });

	expect(play(session, 2)).toEqual([undefined, "The session played its turn count of 2"]);
	expect(session.status()).toMatchObject({ values: { turnsPerSession: 2 }, counted: { turnsPerSession: 2 }, overrides: [] });
	expect(session.limits().turnsPerSession).toBe(2);
});

test("a saved value replaces its override as the config value, and counts from when it was set", () => {
	const session = fakeLimits(CONFIG);

	play(session, 0, 500);
	session.setLimits({ tokensPerSession: 300, tokensPerTurn: 40 }, { save: false });
	play(session, 0, 100);
	session.setLimits({ tokensPerSession: 300 }, { save: true });

	expect(session.status()).toMatchObject({ values: { tokensPerSession: 900, tokensPerTurn: 40 }, counted: { tokensPerSession: 600 }, overrides: ["tokensPerTurn"] });
	expect(session.limits().tokensPerSession).toBe(900);
	expect(CONFIG.tokensPerSession).toBe(1000);
});

describe("limitsCalls", () => {
	let root: string;
	let file: string;

	beforeEach(() => {
		root = fs.mkdtempSync(path.join(os.tmpdir(), "limits-"));
		file = path.join(root, "sentient-systems.yaml");
	});

	afterEach(() => {
		vi.restoreAllMocks();
		fs.rmSync(root, { recursive: true, force: true, maxRetries: 3 });
	});

	// The calls over a store at this state, with each status it sends.
	function calling(state: Partial<SessionState> = {}, config: Limits = DEFAULT_LIMITS) {
		const warn = vi.fn();
		const limits = sessionLimits(settingsStore({ ...configWithKeys({}), limits: config }, file, warn));
		const store = fakeStore(state, limits);
		const sent: SessionStatus[] = [];

		store.listen((status) => sent.push(status));

		return { calls: limitsCalls({ store, limits }), limits, store, warn, sent };
	}

	test("send the limits that apply and the overrides on each change, and nothing for a refused value", () => {
		const { calls, sent } = calling({}, { ...DEFAULT_LIMITS, tokensPerSession: 1000 });

		calls.setLimits({ costPerSession: 5 }, { save: false });
		calls.setLimits({ costPerSession: 0 }, { save: false });
		calls.setLimits({ turnsPerSession: 0 }, { save: false });

		expect(sent).toHaveLength(1);
		expect(sent[0]?.limits).toEqual({ values: { turnsPerSession: -1, tokensPerTurn: -1, tokensPerSession: 1000, costPerTurn: -1, costPerSession: 5 }, counted: { turnsPerSession: 0, tokensPerSession: 0, costPerSession: 0 }, overrides: ["costPerSession"] });

		calls.setLimits({ turnsPerSession: 4 }, { save: false });

		expect(sent.at(-1)?.limits).toMatchObject({ values: { turnsPerSession: 4 }, overrides: ["turnsPerSession", "costPerSession"] });

		calls.useConfigValue("turnsPerSession");
		calls.useConfigValue("costPerSession");

		expect(sent).toHaveLength(4);
		expect(sent.at(-1)?.limits).toMatchObject({ values: { turnsPerSession: -1, tokensPerSession: 1000, costPerSession: -1 }, overrides: [] });
	});

	test("refuse with the action's reason, and change nothing", () => {
		const { calls, limits, sent } = calling({ connection: "mcp" });

		expect(calls.setLimits({ costPerSession: 5 }, { save: false })).toEqual({ ok: false, errors: ["The MCP client plays the turns"] });
		calls.useConfigValue("costPerSession");

		expect(limits.status().overrides).toEqual([]);
		expect(sent).toEqual([]);
	});

	test("with save, write the value to the config file with its comments, as a config value that counts from when it was set", () => {
		const { calls, limits } = calling();

		fs.writeFileSync(file, "limits:\n  # Played per session.\n  turnsPerSession: -1\n");
		limits.turnEnded();

		expect(calls.setLimits({ turnsPerSession: 2 }, { save: true })).toEqual({ ok: true });
		expect(limits.status()).toMatchObject({ values: { turnsPerSession: 3 }, overrides: [] });
		expect(fs.readFileSync(file, "utf8")).toBe("limits:\n  # Played per session.\n  turnsPerSession: 2\n");
	});

	test("with save, keep a value it couldn't save for this session as the config value, and warn", () => {
		const { calls, limits, warn } = calling();

		fs.writeFileSync(file, "limits:\n  costPerSession: -1\n");
		// A folder where the temporary file goes makes the write fail.
		fs.mkdirSync(`${file}.tmp`);

		expect(calls.setLimits({ costPerSession: 3 }, { save: true })).toEqual({ ok: true });
		expect(limits.status()).toMatchObject({ values: { costPerSession: 3 }, overrides: [] });
		expect(warn).toHaveBeenCalledExactlyOnceWith(expect.stringMatching(/^Couldn't save limits to .*, so it holds for this session only: /));
		expect(fs.readFileSync(file, "utf8")).toBe("limits:\n  costPerSession: -1\n");
	});

	test("with save, save nothing for a refused value", () => {
		const { calls } = calling();

		expect(calls.setLimits({ turnsPerSession: 0 }, { save: true })).toMatchObject({ ok: false });
		expect(fs.existsSync(file)).toBe(false);
	});
});
