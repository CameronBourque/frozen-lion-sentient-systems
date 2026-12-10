// Tests for control/limits.ts: overrides over the config file's limits,
// checked as the config file checks them, and the session's counts.

import { expect, test } from "vitest";
import { DEFAULT_LIMITS, type Limits, parseConfig } from "../../src/config.js";
import { type LimitChanges, sessionLimits } from "../../src/control/limits.js";

const CONFIG: Limits = { ...DEFAULT_LIMITS, tokensPerSession: 1000, costPerSession: 5 };

// The errors the config file gets for the same limits.
function configErrors(lines: string): string[] {
	const parsed = parseConfig(`schemaVersion: 2\nlimits:\n${lines}`);

	return parsed.ok ? [] : parsed.errors;
}

test("an override applies over the config value, and leaves the config alone", () => {
	const session = sessionLimits(CONFIG);

	expect(session.setLimits({ tokensPerSession: 50, costPerTurn: 0.5 })).toEqual({ ok: true });
	expect(session.limits()).toEqual({ ...CONFIG, tokensPerSession: 50, costPerTurn: 0.5 });
	expect(CONFIG).toEqual({ ...DEFAULT_LIMITS, tokensPerSession: 1000, costPerSession: 5 });
});

test("a later override keeps the earlier ones, and -1 sets no limit", () => {
	const session = sessionLimits(CONFIG);

	session.setLimits({ tokensPerTurn: 200 });
	session.setLimits({ costPerSession: -1 });

	expect(session.limits()).toMatchObject({ tokensPerTurn: 200, costPerSession: -1, tokensPerSession: 1000 });
});

test("a refused value gets the config file's message, and sets none of the change", () => {
	const session = sessionLimits(CONFIG);
	const result = session.setLimits({ tokensPerTurn: 1.5, costPerSession: 2 });

	expect(result).toEqual({ ok: false, errors: configErrors("  tokensPerTurn: 1.5") });
	expect(result).toEqual({ ok: false, errors: [expect.stringMatching(/^limits\.tokensPerTurn: Write -1 for no limit/) as unknown] });
	expect(session.limits()).toEqual(CONFIG);
});

test("refuses every bad value at once, and a limit it doesn't set", () => {
	const session = sessionLimits(CONFIG);
	const changes = { costPerTurn: 0, tokensPerSession: -2, turnMinutes: 1 } as LimitChanges;

	expect(session.setLimits(changes)).toEqual({ ok: false, errors: ["limits.costPerTurn: Write -1 for no limit, or a dollar amount above 0, with no quotes", "limits.tokensPerSession: Write -1 for no limit, or a whole number above 0, with no quotes", "limits.turnMinutes: Unknown field"] });
	expect(session.limits()).toEqual(CONFIG);
});

test("useConfigValue removes an override, and leaves the others", () => {
	const session = sessionLimits(CONFIG);

	session.setLimits({ tokensPerSession: 50, costPerSession: 1 });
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
	const session = sessionLimits(DEFAULT_LIMITS);

	session.setLimits({ turnsPerSession: 3 });

	expect(play(session, 2)).toEqual([undefined, undefined]);
	expect(session.reached()).toBeUndefined();
	expect(play(session, 1)).toEqual(["The session played its turn count of 3"]);
	expect(session.reached()).toBe("The session played its turn count of 3");
});

test("a turn count set after turns are played counts from then", () => {
	const session = sessionLimits(DEFAULT_LIMITS);

	play(session, 5);
	session.setLimits({ turnsPerSession: 3 });

	expect(session.status()).toMatchObject({ values: { turnsPerSession: 8 }, counted: { turnsPerSession: 5 } });
	expect(play(session, 3)).toEqual([undefined, undefined, "The session played its turn count of 8"]);
});

test("a spending limit counts from the launch, and one set later from then", () => {
	const session = sessionLimits(CONFIG);

	play(session, 0, 1000);

	expect(session.reached()).toBe("The session reached its token limit of 1000");

	session.setLimits({ tokensPerSession: 300, tokensPerTurn: 50 });

	expect(session.limits()).toMatchObject({ tokensPerSession: 1300, tokensPerTurn: 50 });
	expect(session.status()).toMatchObject({ values: { tokensPerSession: 1300, tokensPerTurn: 50 }, counted: { tokensPerSession: 1000 } });
	expect(session.reached()).toBeUndefined();
});

test("useConfigValue counts the config value from then", () => {
	const session = sessionLimits(CONFIG);

	session.setLimits({ costPerSession: 1 });
	session.spend.cost += 2;
	session.useConfigValue("costPerSession");
	session.useConfigValue("turnsPerSession");

	expect(session.limits().costPerSession).toBe(7);
	expect(session.status()).toMatchObject({ values: { turnsPerSession: -1, costPerSession: 7 }, overrides: [] });
	expect(session.reached()).toBeUndefined();
});

test("names a reached cost limit", () => {
	const session = sessionLimits(CONFIG);

	session.spend.cost += 5;

	expect(session.reached()).toBe("The session reached its cost limit of $5");
});

test("a turn limit from the config file counts from the launch, with no override", () => {
	const session = sessionLimits({ ...DEFAULT_LIMITS, turnsPerSession: 2 });

	expect(play(session, 2)).toEqual([undefined, "The session played its turn count of 2"]);
	expect(session.status()).toMatchObject({ values: { turnsPerSession: 2 }, counted: { turnsPerSession: 2 }, overrides: [] });
	expect(session.limits().turnsPerSession).toBe(2);
});

test("a saved value becomes the config value, and keeps counting from when it was set", () => {
	const session = sessionLimits(CONFIG);

	play(session, 0, 500);
	session.setLimits({ tokensPerSession: 300, tokensPerTurn: 40 });
	play(session, 0, 100);
	session.saved({ tokensPerSession: 300 });

	expect(session.status()).toMatchObject({ values: { tokensPerSession: 800, tokensPerTurn: 40 }, counted: { tokensPerSession: 600 }, overrides: ["tokensPerTurn"] });
	expect(CONFIG.tokensPerSession).toBe(1000);
});
