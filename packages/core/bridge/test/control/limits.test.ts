// Tests for control/limits.ts: overrides over the config file's spending
// limits, checked as the config file checks them.

import { expect, test } from "vitest";
import { DEFAULT_LIMITS, type Limits, parseConfig } from "../../src/config.js";
import { type LimitChanges, sessionLimits } from "../../src/control/limits.js";

const CONFIG: Limits = { ...DEFAULT_LIMITS, tokensPerRun: 1000, costPerRun: 5 };

// The errors the config file gets for the same limits.
function configErrors(lines: string): string[] {
	const parsed = parseConfig(`schemaVersion: 1\nlimits:\n${lines}`);

	return parsed.ok ? [] : parsed.errors;
}

test("an override applies over the config value, and leaves the config alone", () => {
	const session = sessionLimits(CONFIG);

	expect(session.setLimits({ tokensPerRun: 50, costPerTurn: 0.5 })).toEqual({ ok: true });
	expect(session.limits()).toEqual({ ...CONFIG, tokensPerRun: 50, costPerTurn: 0.5 });
	expect(CONFIG).toEqual({ ...DEFAULT_LIMITS, tokensPerRun: 1000, costPerRun: 5 });
});

test("a later override keeps the earlier ones, and -1 sets no limit", () => {
	const session = sessionLimits(CONFIG);

	session.setLimits({ tokensPerTurn: 200 });
	session.setLimits({ costPerRun: -1 });

	expect(session.limits()).toMatchObject({ tokensPerTurn: 200, costPerRun: -1, tokensPerRun: 1000 });
});

test("a refused value gets the config file's message, and sets none of the change", () => {
	const session = sessionLimits(CONFIG);
	const result = session.setLimits({ tokensPerTurn: 1.5, costPerRun: 2 });

	expect(result).toEqual({ ok: false, errors: configErrors("  tokensPerTurn: 1.5") });
	expect(result).toEqual({ ok: false, errors: [expect.stringMatching(/^limits\.tokensPerTurn: Write -1 for no limit/) as unknown] });
	expect(session.limits()).toEqual(CONFIG);
});

test("refuses every bad value at once, and a limit it doesn't set", () => {
	const session = sessionLimits(CONFIG);
	const changes = { costPerTurn: 0, tokensPerRun: -2, turnMinutes: 1 } as LimitChanges;

	expect(session.setLimits(changes)).toEqual({ ok: false, errors: ["limits.costPerTurn: Write -1 for no limit, or a dollar amount above 0, with no quotes", "limits.tokensPerRun: Write -1 for no limit, or a whole number above 0, with no quotes", "limits.turnMinutes: Unknown field"] });
	expect(session.limits()).toEqual(CONFIG);
});

test("useConfigValue removes an override, and leaves the others", () => {
	const session = sessionLimits(CONFIG);

	session.setLimits({ tokensPerRun: 50, costPerRun: 1 });
	session.useConfigValue("tokensPerRun");
	session.useConfigValue("tokensPerTurn");

	expect(session.limits()).toEqual({ ...CONFIG, costPerRun: 1 });
});
