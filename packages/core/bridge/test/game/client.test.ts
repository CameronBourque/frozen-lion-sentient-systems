// Tests: docs/design/core/bridge/game-client.md

import { beforeEach, describe, expect, test } from "vitest";
import { z } from "zod";
import { explainFailure, type GameClient } from "../../src/game/client.js";
import { TunerLuaError, TunerMissingStateError, TunerTimeoutError } from "../../src/tuner/client.js";
import { Tag } from "../../src/tuner/framing.js";
import { type FakeGame, startGame } from "../tuner/fake-game.js";

const SCHEMA = z.object({ name: z.string() });

describe("call", () => {
	let game: FakeGame;
	let client: GameClient;

	beforeEach(async () => {
		({ game, client } = await startGame());
	});

	// A read between another's build and piece takes that read's JSON.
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
		keepOneStash({ "GetA(1, \"x\")": "{\"name\":\"A\"}", "GetB()": "{\"name\":\"B\"}" });

		const [a, b] = await Promise.all([client.call("GetA", [1, "x"], SCHEMA, "a"), client.call("GetB", [], SCHEMA, "b")]);

		expect(a).toEqual({ ok: true, value: { name: "A" }, bytes: 12 });
		expect(b).toEqual({ ok: true, value: { name: "B" }, bytes: 12 });
	});

	test("runs the next read after one that fails", async () => {
		keepOneStash({ "GetA()": new Error("attempt to call a nil value"), "GetB()": "{\"name\":\"B\"}" });

		const [a, b] = await Promise.all([client.call("GetA", [], SCHEMA, "a"), client.call("GetB", [], SCHEMA, "b")]);

		expect(a).toEqual({ ok: false, error: "The a request failed in the game: attempt to call a nil value" });
		expect(b).toEqual({ ok: true, value: { name: "B" }, bytes: 12 });
	});
});

test("forgetStates lists the states again on the next call", async () => {
	const { game, client } = await startGame();

	await client.lines("print", [1]);
	client.forgetStates();
	await client.lines("print", [1]);

	expect(game.received.filter((frame) => frame.tag === Tag.StateList)).toHaveLength(2);
});

test("lines sends the call with its arguments and returns the printed lines", async () => {
	const { game, client } = await startGame();

	game.onCommand = (_stateIndex, lua) => (lua === "SentientSystems_GetVersion()" ? { output: ["a", "b"] } : {});

	expect(await client.lines("SentientSystems_GetVersion")).toEqual(["a", "b"]);
});

describe("answers", () => {
	test("is true when the game runs the command, even with a Lua error", async () => {
		const { game, client } = await startGame();

		expect(await client.answers()).toBe(true);
		game.onCommand = () => ({ luaError: "attempt to call a nil value" });
		expect(await client.answers()).toBe(true);
	});

	test("is false when the game doesn't reply or the core mod's state is missing", async () => {
		const silent = await startGame();

		silent.game.onCommand = () => undefined;
		expect(await silent.client.answers()).toBe(false);

		const loading = await startGame([{ index: 0, name: "Main State" }]);

		expect(await loading.client.answers()).toBe(false);
	});
});

describe("explainFailure", () => {
	const RETRY = ". The bridge checks again when it reconnects";

	test("adds the retry text to a missing state and a timeout", () => {
		expect(explainFailure(new TunerMissingStateError(), "state request", RETRY)).toBe(
			"The core mod's state SentientSystemsCore_UI isn't loaded. Turn on Sentient Systems Core in Additional Content, then load a game" + RETRY,
		);
		expect(explainFailure(new TunerTimeoutError(), "state request", RETRY)).toBe(
			"The game didn't answer the state request in time, maybe because a game is loading" + RETRY,
		);
	});

	test("gives the first line of a Lua error, with no retry text", () => {
		expect(explainFailure(new TunerLuaError("no player 0\nstack traceback:", []), "state request", RETRY)).toBe("The state request failed in the game: no player 0");
	});

	test("gives the message of any other error, or the value itself", () => {
		expect(explainFailure(new Error("Disconnected"), "state request")).toBe("The state request failed: Disconnected");
		expect(explainFailure("boom", "state request")).toBe("The state request failed: boom");
	});
});
