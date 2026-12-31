// Tests for turn.ts, against the fake game.

import { describe, expect, test } from "vitest";
import { runAction } from "../../src/actions/actions.js";
import { endTurn } from "../../src/actions/turn.js";
import { startGame } from "../tuner/fake-game.js";

describe("the end turn spec", () => {
	test.each([
		{ force: undefined, lua: "SentientSystems_EndTurn(0, false)" },
		{ force: true, lua: "SentientSystems_EndTurn(0, true)" },
	])("sends force as $force", async ({ force, lua }) => {
		const { game, client } = await startGame();

		game.onCommand = (_stateIndex, command) => ({
			[`SentientSystems_Stash(${lua})`]: { output: ["1"] },
			"SentientSystems_PrintPiece(1)": { output: ["{\"ok\":true}"] },
		})[command] ?? {};

		expect(await runAction(client, endTurn, 0, { force })).toEqual({ ok: true });
	});

	test("reads the blockers a forced end skipped", async () => {
		const { game, client } = await startGame();
		const skipped = { list: [{ type: "ENDTURN_BLOCKING_RESEARCH", choice: "techs" }], units: [131073] };

		game.onCommand = (_stateIndex, command) => ({
			"SentientSystems_Stash(SentientSystems_EndTurn(0, true))": { output: ["1"] },
			"SentientSystems_PrintPiece(1)": { output: [JSON.stringify({ ok: true, skipped })] },
		})[command] ?? {};

		expect(await runAction(client, endTurn, 0, { force: true })).toEqual({ ok: true, skipped });
	});
});
