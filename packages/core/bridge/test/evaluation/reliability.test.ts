import { describe, expect, test } from "vitest";
import type { GameRecord } from "../../src/evaluation/game-data.js";
import type { GameData } from "../../src/evaluation/read-game.js";
import { measureReliability } from "../../src/evaluation/reliability.js";

function ended(turn: number, player = 3): GameRecord {
	return { event: "turn_ended", player, turn };
}

function action(ok: boolean, player = 3): GameRecord {
	return { event: "action", tool: "move_unit", player, reason: "Scout ahead", args: {}, ok };
}

function call(inputTokens: number, outputTokens: number, cost?: number, id = "claude-x"): GameRecord {
	return { event: "model_call", provider: "anthropic", id, inputTokens, cacheReadTokens: 0, cacheWriteTokens: 0, outputTokens, ...(cost === undefined ? {} : { cost }) };
}

function game(...records: GameRecord[]): GameData {
	return { player: 3, records, warnings: [] };
}

describe("measureReliability", () => {
	test("counts the agent's actions, forced turns, and stopped turns, and leaves out other players", () => {
		const { game: whole } = measureReliability(game(
			action(true),
			action(false),
			action(false, 5),
			{ event: "turn_forced", player: 3, reason: "Slow", limit: "turnMinutes" },
			{ event: "turn_forced", player: 5, reason: "Slow", limit: "turnMinutes" },
			{ event: "metrics_failed", turn: 1, reason: "no log file" },
			ended(1, 5),
			ended(1),
			action(true),
			{ event: "turn_forced", player: 3, reason: "Busy", limit: "actionsPerTurn" },
			{ event: "turn_stopped", player: 3, reason: "Out of money", limit: "costPerSession", stopRun: true },
			ended(2),
		));

		expect(whole).toMatchObject({
			turnsEnded: 2,
			actions: 3,
			failedActions: 1,
			failedActionRate: 1 / 3,
			forcedTurns: 2,
			forcedByLimit: { turnMinutes: 1, actionsPerTurn: 1 },
			stoppedTurns: 1,
			missing: [],
		});
	});

	test("gives the cost and tokens per turn that ended, with each model's own numbers", () => {
		const { game: whole } = measureReliability(game(
			call(100, 10, 0.5),
			ended(1),
			call(300, 30, 1.5),
			call(200, 20, 1, "claude-y"),
			ended(2),
		));

		expect(whole).toMatchObject({ inputTokensPerTurn: 300, outputTokensPerTurn: 30, costPerTurn: 1.5 });
		expect(whole.models).toEqual([
			{ provider: "anthropic", id: "claude-x", calls: 2, turns: 2, inputTokensPerTurn: 200, outputTokensPerTurn: 20, costPerTurn: 1 },
			{ provider: "anthropic", id: "claude-y", calls: 1, turns: 1, inputTokensPerTurn: 200, outputTokensPerTurn: 20, costPerTurn: 1 },
		]);
	});

	test("marks the cost missing when a model has no price, and keeps the tokens and the priced model's cost", () => {
		const { game: whole } = measureReliability(game(call(100, 10, 0.5), action(true), ended(1), call(100, 10, undefined, "gpt-x"), ended(2)));

		expect(whole).toMatchObject({ inputTokensPerTurn: 100, costPerTurn: null });
		expect(whole.missing).toEqual([{ name: "costPerTurn", reason: "a model call has no price" }]);
		expect(whole.models.map(({ id, costPerTurn }) => [id, costPerTurn])).toEqual([["claude-x", 0.5], ["gpt-x", null]]);
	});

	test("counts a turn started again once, with the records of both plays", () => {
		const { game: whole } = measureReliability(game(call(100, 10, 1), ended(4), action(false), call(100, 10, 1), ended(4)));

		expect(whole).toMatchObject({ turnsEnded: 1, actions: 1, costPerTurn: 2 });
	});

	test("counts the records of a turn that never ended, but not its calls' cost", () => {
		const { game: whole } = measureReliability(game(call(100, 10, 1), ended(1), action(false), call(500, 50, 5)));

		expect(whole).toMatchObject({ turnsEnded: 1, actions: 1, failedActions: 1, costPerTurn: 1, inputTokensPerTurn: 100 });
	});

	test("keeps the turns played before a load", () => {
		const { game: whole } = measureReliability(game(ended(1), action(true), ended(2), action(true), ended(1), action(false), ended(2)));

		expect(whole).toMatchObject({ turnsEnded: 2, actions: 3, failedActions: 1 });
	});

	test("sums each window from the turn after the snapshot before it, and gives the last window a turn that never ended", () => {
		const records: GameRecord[] = [];

		for (let turn = 8; turn <= 21; turn += 1) {
			records.push(action(turn !== 15), call(10, 1, 1), ended(turn));
		}

		records.push(action(false));

		const { windows } = measureReliability(game(...records));

		expect([...windows.keys()]).toEqual([10, 20, 21]);
		expect(windows.get(10)).toMatchObject({ turnsEnded: 3, actions: 3, failedActions: 0, costPerTurn: 1 });
		expect(windows.get(20)).toMatchObject({ turnsEnded: 10, actions: 10, failedActions: 1 });
		expect(windows.get(21)).toMatchObject({ turnsEnded: 1, actions: 2, failedActions: 1 });
	});

	test("marks the failed action rate missing in a window with no actions", () => {
		const { game: whole } = measureReliability(game(call(10, 1, 1), ended(1)));

		expect(whole.failedActionRate).toBeNull();
		expect(whole.missing).toEqual([{ name: "failedActionRate", reason: "no action records" }]);
	});

	test("marks the per-turn numbers missing when no turn ended", () => {
		// The agent's turn comes from the metrics lines, as it never ended.
		const metrics = new Map([[1, {}]]);
		const { game: whole } = measureReliability({ ...game(action(true), call(10, 1, 1)), metrics });

		expect(whole.missing.map(({ name, reason }) => [name, reason])).toEqual([
			["inputTokensPerTurn", "no turn ended"],
			["outputTokensPerTurn", "no turn ended"],
			["costPerTurn", "no turn ended"],
		]);
	});

	test("marks the decisions numbers missing in a log with no decisions records", () => {
		const { game: whole } = measureReliability(game(ended(1), { event: "turn_forced", player: 3, reason: "Slow", limit: "turnMinutes" }, ended(2)));

		expect(whole).toMatchObject({ turnsEnded: 2, forcedTurns: 1, failedActionRate: null, costPerTurn: null, models: [] });
		expect(new Set(whole.missing.map(({ reason }) => reason))).toEqual(new Set(["the log holds no decisions records"]));
		expect(whole.missing).toHaveLength(4);
	});
});
