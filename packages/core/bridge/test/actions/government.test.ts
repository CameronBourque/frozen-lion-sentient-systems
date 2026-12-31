// Tests for government.ts, against the fake game.

import { beforeEach, describe, expect, test } from "vitest";
import { runAction } from "../../src/actions/actions.js";
import { setPolicies } from "../../src/actions/government.js";
import type { GameClient } from "../../src/game/client.js";
import { QUIET } from "../mcp/tools.js";
import { type FakeGame, startGame } from "../tuner/fake-game.js";

describe("the set policies spec", () => {
	let game: FakeGame;
	let client: GameClient;

	beforeEach(async () => {
		({ game, client } = await startGame());
	});

	test("sends each slot by its number, with false for an empty slot", async () => {
		const stash = "SentientSystems_Stash(SentientSystems_SetPolicies(0, { [0] = \"POLICY_DISCIPLINE\", [1] = false }))";

		game.onCommand = (_stateIndex, lua) => ({ [stash]: { output: ["1"] }, "SentientSystems_PrintPiece(1)": { output: ["{\"ok\":true}"] } })[lua] ?? {};

		expect(await runAction({ client, logger: QUIET }, setPolicies, 0, { slots: ["POLICY_DISCIPLINE", null] })).toEqual({ ok: true });
	});

	test("escapes a policy's quotes", async () => {
		const stash = "SentientSystems_Stash(SentientSystems_SetPolicies(0, { [0] = \"X\\034}\" }))";

		game.onCommand = (_stateIndex, lua) => ({ [stash]: { output: ["1"] }, "SentientSystems_PrintPiece(1)": { output: ["{\"ok\":true}"] } })[lua] ?? {};

		expect(await runAction({ client, logger: QUIET }, setPolicies, 0, { slots: ["X\"}"] })).toEqual({ ok: true });
	});

	test("returns the core mod's reason", async () => {
		const stash = "SentientSystems_Stash(SentientSystems_SetPolicies(0, {}))";
		const reason = "Give a policy, or none, for each of your 2 slots, 0 to 1, as the government choice lists them.";

		game.onCommand = (_stateIndex, lua) => ({ [stash]: { output: ["1"] }, "SentientSystems_PrintPiece(1)": { output: [JSON.stringify({ ok: false, reason })] } })[lua] ?? {};

		expect(await runAction({ client, logger: QUIET }, setPolicies, 0, { slots: [] })).toEqual({ ok: false, reason });
	});
});
