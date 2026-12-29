// Tests: docs/design/core/mod/actions/deals.md

import { describe, expect, test } from "vitest";
import { waitForPeace } from "../../src/actions/deals.js";
import { startGame } from "../tuner/fake-game.js";

describe("waitForPeace", () => {
	const PROPOSE = "SentientSystems_ProposePeace(0, 10)";
	const RESULT = "SentientSystems_GetPeaceResult(0, 10)";
	const AT_WAR = "{\"ok\":false,\"reason\":\"Player 10 hasn't accepted peace. You are still at war.\"}";
	const WAIT = { timeoutMs: 100, intervalMs: 10 };

	// readsUntilPeace undefined means the war never ends.
	async function startPeace(proposed: string, readsUntilPeace?: number) {
		const { game, client } = await startGame();
		let reads = 0;
		let stashed = "";

		game.onCommand = (_stateIndex, command) => {
			if (command === `SentientSystems_Stash(${PROPOSE})`) {
				stashed = proposed;
			} else if (command === `SentientSystems_Stash(${RESULT})`) {
				reads++;
				stashed = readsUntilPeace !== undefined && reads >= readsUntilPeace ? "{\"ok\":true}" : AT_WAR;
			} else if (command === "SentientSystems_PrintPiece(1)") {
				return { output: [stashed] };
			} else {
				return {};
			}

			return { output: ["1"] };
		};

		return { client, reads: () => reads };
	}

	test("waits until the war ends", async () => {
		const { client, reads } = await startPeace("{\"ok\":true}", 3);

		expect(await waitForPeace(client, 0, 10, WAIT)).toEqual({ ok: true });
		expect(reads()).toBe(3);
	});

	test("fails when the war goes on after the wait", async () => {
		const { client } = await startPeace("{\"ok\":true}");

		expect(await waitForPeace(client, 0, 10, WAIT)).toEqual({ ok: false, reason: "Player 10 hasn't accepted peace. You are still at war." });
	});

	test("returns a held proposal without waiting", async () => {
		const { client, reads } = await startPeace("{\"ok\":true,\"held\":true}");

		expect(await waitForPeace(client, 0, 10, WAIT)).toEqual({ ok: true, held: true });
		expect(reads()).toBe(0);
	});

	test("returns a refused proposal without waiting", async () => {
		const refused = "{\"ok\":false,\"reason\":\"You aren't at war with player 10.\"}";
		const { client, reads } = await startPeace(refused);

		expect(await waitForPeace(client, 0, 10, WAIT)).toEqual({ ok: false, reason: "You aren't at war with player 10." });
		expect(reads()).toBe(0);
	});
});
