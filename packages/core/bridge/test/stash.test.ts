// Tests for stash.ts, against a fake game that keeps one stash, as the core mod
// does.

import { beforeEach, describe, expect, test } from "vitest";
import { z } from "zod";
import { readStash } from "../src/stash.js";
import type { TunerClient } from "../src/tuner/client.js";
import { type FakeGame, startGame } from "./tuner/fake-game.js";

const SCHEMA = z.object({ name: z.string() });

describe("readStash", () => {
	let game: FakeGame;
	let client: TunerClient;

	beforeEach(async () => {
		({ game, client } = await startGame());
	});

	// Each call's JSON, or an error for a call that fails in the game. A new
	// stash replaces the last one, so a read that runs between another read's
	// build and its piece takes that read's JSON.
	function keepOneStash(calls: Record<string, string | Error>): void {
		let stashed = "";

		game.onCommand = (_stateIndex, lua) => {
			const call = /^SentientSystems_Stash\((.*)\)$/.exec(lua)?.[1];

			if (call === undefined) {
				return { output: [stashed] };
			}

			const json = calls[call];

			if (json instanceof Error) {
				return { luaError: json.message };
			}

			stashed = json;

			return { output: ["1"] };
		};
	}

	test("gives two reads started together each their own JSON", async () => {
		keepOneStash({ "GetA()": "{\"name\":\"A\"}", "GetB()": "{\"name\":\"B\"}" });

		const [a, b] = await Promise.all([readStash(client, "GetA()", SCHEMA, "a"), readStash(client, "GetB()", SCHEMA, "b")]);

		expect(a).toEqual({ ok: true, value: { name: "A" }, bytes: 12 });
		expect(b).toEqual({ ok: true, value: { name: "B" }, bytes: 12 });
	});

	test("runs the next read after one that fails", async () => {
		keepOneStash({ "GetA()": new Error("attempt to call a nil value"), "GetB()": "{\"name\":\"B\"}" });

		const [a, b] = await Promise.all([readStash(client, "GetA()", SCHEMA, "a"), readStash(client, "GetB()", SCHEMA, "b")]);

		expect(a).toEqual({ ok: false, error: "The a request failed in the game: attempt to call a nil value" });
		expect(b).toEqual({ ok: true, value: { name: "B" }, bytes: 12 });
	});
});
