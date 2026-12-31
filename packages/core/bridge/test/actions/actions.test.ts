// Tests for actions.ts, against the fake game.

import { beforeEach, describe, expect, test } from "vitest";
import { z } from "zod";
import { action, runAction, sendAction } from "../../src/actions/actions.js";
import type { GameClient } from "../../src/game/client.js";
import { QUIET } from "../mcp/tools.js";
import { type CommandResult, type FakeGame, startGame } from "../tuner/fake-game.js";

const NAME = "SentientSystems_MoveUnit";
const ARGS = [0, 65536, 12, 8];
const STASH = "SentientSystems_Stash(SentientSystems_MoveUnit(0, 65536, 12, 8))";

describe("sendAction", () => {
	let game: FakeGame;
	let client: GameClient;

	beforeEach(async () => {
		({ game, client } = await startGame());
	});

	function stash(json: string): void {
		const results: Record<string, CommandResult> = { [STASH]: { output: ["1"] }, "SentientSystems_PrintPiece(1)": { output: [json] } };

		game.onCommand = (_stateIndex, lua) => results[lua] ?? {};
	}

	test("runs the call in the core mod's state and returns a success", async () => {
		stash("{\"ok\":true}");

		expect(await sendAction(client, NAME, ARGS)).toEqual({ ok: true });
		expect(game.commands.map(({ stateIndex, lua }) => ({ stateIndex, lua }))).toEqual([
			{ stateIndex: 130, lua: STASH },
			{ stateIndex: 130, lua: "SentientSystems_PrintPiece(1)" },
		]);
	});

	test("returns the reason of a failure", async () => {
		stash("{\"ok\":false,\"reason\":\"That tile is out of reach.\"}");

		expect(await sendAction(client, NAME, ARGS)).toEqual({ ok: false, reason: "That tile is out of reach." });
	});

	test("returns a failure without a reason as a failed result", async () => {
		stash("{\"ok\":false}");

		const result = await sendAction(client, NAME, ARGS);

		expect(result.ok).toBe(false);
		expect(result.ok === false && result.reason).toContain("doesn't match the schema");
	});

	test("returns the game's error as a failed result", async () => {
		game.onCommand = () => ({ luaError: "attempt to call a nil value\nstack traceback:" });

		expect(await sendAction(client, NAME, ARGS)).toEqual({ ok: false, reason: "The action result request failed in the game: attempt to call a nil value" });
	});
});

describe("runAction", () => {
	test("sends a spec's call with the player first, then its arguments", async () => {
		const { game, client } = await startGame();
		const spec = action({ tool: "move_unit", description: "", input: z.object({ unitID: z.int() }), lua: NAME, args: ({ unitID }) => [unitID, 12, 8] });

		game.onCommand = (_stateIndex, lua) => ({ [STASH]: { output: ["1"] }, "SentientSystems_PrintPiece(1)": { output: ["{\"ok\":true}"] } })[lua] ?? {};

		expect(await runAction({ client, logger: QUIET }, spec, 0, { unitID: 65536 })).toEqual({ ok: true });
	});

	test("runs a spec's own run in place of a call", async () => {
		const { game, client } = await startGame();
		const spec = action({ tool: "wait", description: "", input: z.object({ turns: z.int() }), calls: [], run: (_client, playerID, { turns }) => Promise.resolve({ ok: false as const, reason: `${playerID} waits ${turns}` }) });

		expect(await runAction({ client, logger: QUIET }, spec, 3, { turns: 2 })).toEqual({ ok: false, reason: "3 waits 2" });
		expect(game.commands).toEqual([]);
	});
});
