// Tests for control/limits-menu.ts: the rows the Limits menu asks with, through
// a fake ask.

import { describe, expect, test, vi } from "vitest";
import type { LimitsStatus } from "../../src/control/limits.js";
import { openLimits } from "../../src/control/limits-menu.js";
import type { RunStatus } from "../../src/control/runs.js";

// A turn count and a cost per run set for the session, and a token limit per
// run from the config file.
const LIMITS: LimitsStatus = {
	turns: 10,
	turnsLeft: 3,
	spending: { tokensPerTurn: -1, tokensPerRun: 2000000, costPerTurn: -1, costPerRun: 5 },
	overrides: ["turns", "costPerRun"],
};

function menuIo(answer: number | undefined) {
	return {
		control: { status: () => ({ limits: LIMITS }) as RunStatus },
		ask: vi.fn(() => Promise.resolve(answer)),
	};
}

describe("openLimits", () => {
	test("asks with each limit's value, its override, and Back, which Esc chooses", async () => {
		const io = menuIo(5);

		expect(await openLimits(io)).toBe(true);
		expect(io.ask).toHaveBeenCalledWith("Limits", [
			"Stop after turns    10 (set for this session)",
			"Tokens per turn     no limit",
			"Tokens per run      2,000,000",
			"Cost per turn       no limit",
			"Cost per run        $5.00 (set for this session)",
			"Back",
		], 0, 5);
	});

	test("returns false when the user cancels", async () => {
		expect(await openLimits(menuIo(undefined))).toBe(false);
	});
});
