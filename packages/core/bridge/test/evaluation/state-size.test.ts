import { describe, expect, test } from "vitest";
import type { GameRecord } from "../../src/evaluation/game-data.js";
import type { GameData } from "../../src/evaluation/read-game.js";
import { measureStateSize } from "../../src/evaluation/state-size.js";
import type { RunMode } from "../../src/model/providers/provider.js";

function ended(turn: number): GameRecord {
	return { event: "turn_ended", player: 3, turn };
}

function call(inputTokens: number, id = "claude-x", mode?: RunMode): GameRecord {
	return { event: "model_call", ...(mode === undefined ? {} : { mode }), provider: "anthropic", id, inputTokens, cacheReadTokens: 0, cacheWriteTokens: 0, outputTokens: 10 };
}

// A state of 100 bytes in two sections, unless kind gives other fields.
function state(turn: number, messageBytes: number, kind: { player?: number; answer?: true; again?: true; stateBytes?: number } = {}): GameRecord {
	const { player = 3, stateBytes = 100, ...flags } = kind;

	return { event: "state_size", player, turn, stateBytes, messageBytes, sections: [{ name: "tiles", bytes: 60 }, { name: "player", bytes: 30 }], ...flags };
}

function game(...records: GameRecord[]): GameData {
	return { player: 3, records, warnings: [] };
}

describe("measureStateSize", () => {
	test("fits each model's first call after a turn message as a fixed part plus tokens per byte", () => {
		const { fits } = measureStateSize(game(
			state(1, 1000),
			call(1500),
			call(9999),
			ended(1),
			state(2, 2000),
			call(1800),
			ended(2),
			state(3, 3000, { answer: true }),
			call(2100),
			state(3, 4000),
			call(500, "gpt-y"),
			ended(3),
		));

		expect(fits).toEqual([
			{ provider: "anthropic", id: "claude-x", points: 3, fixedTokens: expect.closeTo(1200) as unknown, tokensPerByte: expect.closeTo(0.3) as unknown, missing: [] },
			{ provider: "anthropic", id: "gpt-y", points: 1, fixedTokens: null, tokensPerByte: null, missing: [{ name: "fixedTokens", reason: "fewer than 2 turn messages" }, { name: "tokensPerByte", reason: "fewer than 2 turn messages" }] },
		]);
	});

	test("fits each run mode on its own, and leaves the mode out when the log doesn't name it", () => {
		const { fits } = measureStateSize(game(
			state(1, 1000),
			call(1500, "claude-x", "api-key"),
			state(2, 2000),
			call(1800, "claude-x", "api-key"),
			state(3, 1000),
			call(9000, "claude-x", "agent-sdk"),
			state(4, 2000),
			call(12000, "claude-x", "agent-sdk"),
			state(5, 1000),
			call(1500),
		));

		expect(fits).toMatchObject([
			{ mode: "api-key", points: 2, tokensPerByte: expect.closeTo(0.3) as unknown },
			{ mode: "agent-sdk", points: 2, tokensPerByte: expect.closeTo(3) as unknown },
			{ points: 1 },
		]);
		expect(fits[2]).not.toHaveProperty("mode");
	});

	test("skips a turn message no call read, and another player's", () => {
		const { fits } = measureStateSize(game(
			state(1, 5000),
			state(1, 1000),
			call(1500),
			state(2, 9000, { player: 5 }),
			call(9000),
			state(2, 2000),
			call(1800),
		));

		expect(fits[0]).toMatchObject({ points: 2, fixedTokens: expect.closeTo(1200) as unknown, tokensPerByte: expect.closeTo(0.3) as unknown });
	});

	test("leaves the fit missing when every turn message has the same bytes", () => {
		const { fits } = measureStateSize(game(state(1, 1000), call(1500), state(2, 1000), call(1600)));

		expect(fits[0]).toMatchObject({ points: 2, tokensPerByte: null, missing: [{ name: "fixedTokens", reason: "every turn message has the same bytes" }, { name: "tokensPerByte", reason: "every turn message has the same bytes" }] });
	});

	test("gives each snapshot the state its turn began with, in bytes and in tokens", () => {
		const { snapshots } = measureStateSize(game(
			state(10, 1000, { answer: true, stateBytes: 7 }),
			call(1500),
			state(10, 2000),
			call(1800),
			state(10, 3000, { again: true, stateBytes: 9 }),
			call(2100),
			ended(10),
		));

		expect(snapshots.get(10)).toEqual({
			bytes: 100,
			tokens: expect.closeTo(30) as unknown,
			sections: [{ name: "tiles", bytes: 60, tokens: expect.closeTo(18) as unknown }, { name: "player", bytes: 30, tokens: expect.closeTo(9) as unknown }],
			missing: [],
		});
	});

	test("marks a snapshot's numbers missing, with the reason, when it has no record, no call, or no fit", () => {
		const { snapshots } = measureStateSize(game(
			ended(10),
			state(20, 1000),
			ended(20),
			state(30, 1000),
			call(1500),
			ended(30),
		));

		expect(snapshots.get(10)).toEqual({ bytes: null, tokens: null, sections: [], missing: [{ name: "bytes", reason: "no state_size record" }, { name: "tokens", reason: "no state_size record" }] });
		expect(snapshots.get(20)).toMatchObject({ bytes: 100, tokens: null, sections: [{ name: "tiles", bytes: 60, tokens: null }, { name: "player", bytes: 30, tokens: null }], missing: [{ name: "tokens", reason: "no model call read its turn message" }] });
		expect(snapshots.get(30)).toMatchObject({ bytes: 100, tokens: null, missing: [{ name: "tokens", reason: "claude-x has no tokens per byte" }] });
	});
});
