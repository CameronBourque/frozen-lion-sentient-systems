// Tests for metrics.ts, against the fake game. The stash's failures are tested
// in state.test.ts, through readState.

import { beforeEach, describe, expect, test } from "vitest";
import { readMetrics } from "../../src/metrics/metrics.js";
import type { TunerClient } from "../../src/tuner/client.js";
import { playerMetrics } from "./player-metrics.js";
import { type CommandResult, type FakeGame, startGame } from "../tuner/fake-game.js";

const STASH = "SentientSystems_Stash(SentientSystems_GetMetrics())";
const PIECE = "SentientSystems_PrintPiece(1)";

// The schemas are checked in contract.test.ts.
const METRICS = { players: [playerMetrics(0, 48, { CATEGORY_CIVICS: 3 })] };

describe("readMetrics", () => {
	let game: FakeGame;
	let client: TunerClient;

	beforeEach(async () => {
		({ game, client } = await startGame());
	});

	// Answers each command with the result given for it. Other Lua prints
	// nothing.
	function answer(results: Record<string, CommandResult | undefined>): void {
		game.onCommand = (_stateIndex, lua) => (lua in results ? results[lua] : {});
	}

	test("reads the metrics through the stash from the core mod's state", async () => {
		const json = JSON.stringify(METRICS);

		answer({ [STASH]: { output: ["1"] }, [PIECE]: { output: [json] } });

		expect(await readMetrics(client)).toEqual({ ok: true, value: METRICS, bytes: Buffer.byteLength(json) });
		expect(game.commands.map(({ stateIndex, lua }) => ({ stateIndex, lua }))).toEqual([
			{ stateIndex: 130, lua: STASH },
			{ stateIndex: 130, lua: PIECE },
		]);
	});

	test("names the metrics in the game's error", async () => {
		answer({ [STASH]: { luaError: "attempt to index a nil value" } });

		expect(await readMetrics(client)).toEqual({ ok: false, error: "The metrics request failed in the game: attempt to index a nil value" });
	});
});
