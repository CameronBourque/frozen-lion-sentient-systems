// Tests for mcp/player.ts, against the fake game.

import { expect, test } from "vitest";
import { currentPlayer } from "../../src/mcp/player.js";
import { startGame } from "../tuner/fake-game.js";
import { answerStash } from "./tools.js";

test("currentPlayer asks the core mod's state for the player on each call", async () => {
	const { game, client } = await startGame();

	answerStash(game, { "SentientSystems_GetGame()": { turn: 1, player: 1, name: "Ada" } });

	const player = currentPlayer(client);

	expect(await player()).toEqual({ ok: true, playerID: 1, name: "Ada" });
	expect(game.commands[0]).toMatchObject({ stateIndex: 130 });

	answerStash(game, { "SentientSystems_GetGame()": { turn: 1, player: 2, name: "Dido" } });

	expect(await player()).toEqual({ ok: true, playerID: 2, name: "Dido" });
});

test("currentPlayer fails while no agent has a turn to play", async () => {
	const { game, client } = await startGame();

	answerStash(game, { "SentientSystems_GetGame()": { turn: 1 } });

	expect(await currentPlayer(client)()).toEqual({ ok: false, error: expect.stringContaining("No agent has a turn to play now") as unknown });
});

test("currentPlayer says what to do when the core mod isn't loaded", async () => {
	const { client } = await startGame([{ index: 0, name: "Main State" }]);

	expect(await currentPlayer(client)()).toMatchObject({ ok: false, error: expect.stringContaining("Turn on Sentient Systems Core") as unknown });
});
