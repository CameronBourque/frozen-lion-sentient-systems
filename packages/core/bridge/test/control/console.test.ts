// Tests for control/console.ts: the status lines that a fake control's status
// changes print.

import { describe, expect, test } from "vitest";
import { showStatus } from "../../src/control/console.js";
import type { RunStatus } from "../../src/control/runs.js";

const NO_LIMITS = { tokensPerTurn: -1, tokensPerRun: -1, costPerTurn: -1, costPerRun: -1 };

// A run of model-a on turn 42, with no limits and nothing spent.
function runStatus(changes: Partial<RunStatus> = {}): RunStatus {
	return {
		phase: "running",
		model: { provider: "openai", id: "model-a", effort: "" },
		mode: "api-key",
		turn: 42,
		spend: { tokens: 0, cost: 0 },
		limits: { turns: -1, turnsLeft: -1, spending: NO_LIMITS, overrides: [] },
		...changes,
	};
}

// The text each status prints, in order.
function printed(statuses: RunStatus[]): string[] {
	const written: string[] = [];
	let listener: ((status: RunStatus) => void) | undefined;
	const stop = showStatus({ onStatus: (added) => {
		listener = added;

		return () => {
			listener = undefined;
		};
	} }, (text) => written.push(text));

	statuses.forEach((status) => listener?.(status));
	stop();

	return written;
}

// The status lines one status prints.
function lines(status: RunStatus): string[] {
	return printed([status])[0].trim().split("\n");
}

describe("showStatus", () => {
	test("counts down the turns left", () => {
		const limits = { turns: 10, turnsLeft: 3, spending: NO_LIMITS, overrides: ["turns" as const] };

		expect(lines(runStatus({ limits }))[0]).toBe("Sentient Systems   model-a   running   turn 42   3 of 10 turns left");
	});

	test("leaves out the turns left and the cost with no limit", () => {
		expect(lines(runStatus({ spend: { tokens: 41200, cost: 0 } }))).toEqual([
			"Sentient Systems   model-a   running   turn 42",
			"Run spend: 41,200 tokens",
		]);
	});

	test("shows the spend against its limits", () => {
		const spending = { ...NO_LIMITS, tokensPerRun: 2000000, costPerRun: 5 };
		const status = runStatus({ spend: { tokens: 41200, cost: 0.375 }, limits: { turns: -1, turnsLeft: -1, spending, overrides: [] } });

		expect(lines(status)[1]).toBe("Run spend: 41,200 of 2,000,000 tokens, $0.38 of $5.00");
	});

	test("marks a spend over its limit", () => {
		const spending = { ...NO_LIMITS, tokensPerRun: 40000 };
		const status = runStatus({ spend: { tokens: 41200, cost: 0.38 }, limits: { turns: -1, turnsLeft: -1, spending, overrides: [] } });

		expect(lines(status)[1]).toBe("Run spend: 41,200 of 40,000 tokens (limit reached), $0.38");
	});

	test("names the agents with no model, and leaves out an unknown turn", () => {
		expect(lines(runStatus({ phase: "setup", model: undefined, mode: undefined, turn: undefined }))[0]).toBe("Sentient Systems   no model   setting up");
		expect(lines(runStatus({ phase: "idle", model: undefined, mode: "end-turn-only" }))[0]).toBe("Sentient Systems   end turn only   idle   turn 42");
	});

	test("prints again on each change but the spend", () => {
		const statuses = [
			runStatus(),
			runStatus({ spend: { tokens: 100, cost: 0 } }),
			runStatus({ phase: "stopping", spend: { tokens: 100, cost: 0 } }),
		];

		expect(printed(statuses)).toEqual([
			"\nSentient Systems   model-a   running   turn 42\nRun spend: 0 tokens\n\n",
			"\nSentient Systems   model-a   stopping   turn 42\nRun spend: 100 tokens\n\n",
		]);
	});
});
