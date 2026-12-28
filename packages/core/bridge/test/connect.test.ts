// Tests: docs/design/core/bridge/connect-and-load.md

import { once } from "node:events";
import { afterEach, beforeEach, describe, expect, type MockInstance, test, vi } from "vitest";
import { onConnect } from "../src/connect.js";
import type { GameClient } from "../src/game/client.js";
import { Logger } from "../src/log.js";
import { Tag } from "../src/tuner/framing.js";
import { type FakeGame, startGame } from "./tuner/fake-game.js";

describe("onConnect", () => {
	let game: FakeGame;
	let client: GameClient;
	let logged: MockInstance<typeof console.log>;
	let warned: MockInstance<typeof console.warn>;
	const logger = new Logger("debug");
	const noRun = (): boolean => false;

	beforeEach(async () => {
		({ game, client } = await startGame());
		logged = vi.spyOn(console, "log").mockImplementation(() => {});
		warned = vi.spyOn(console, "warn").mockImplementation(() => {});
	});

	afterEach(() => {
		vi.restoreAllMocks();
	});

	// The text of the only warning, without the time in front.
	function warning(): string {
		expect(warned).toHaveBeenCalledOnce();

		return String(warned.mock.calls[0][0]).replace(/^.*? {2}warning: /, "");
	}

	// Other Lua prints nothing.
	function answer(lines: Record<string, string[]>): void {
		game.onCommand = (_stateIndex, lua) => ({ output: lines[lua] ?? [] });
	}

	test("calls for the version, the seat claim, and then the resync in the core mod's state, and logs both", async () => {
		answer({
			"SentientSystems_GetVersion()": ["[SENTIENTSYSTEMS] CORE_VERSION 0.1.0"],
			"SentientSystems_Resync()": ["[SENTIENTSYSTEMS] AGENT_TURN 0"],
		});

		await onConnect(client, logger, noRun);

		expect(game.commands.map(({ stateIndex, lua }) => ({ stateIndex, lua }))).toEqual([
			{ stateIndex: 130, lua: "SentientSystems_GetVersion()" },
			{ stateIndex: 130, lua: "SentientSystems_SetSeatClaim(false)" },
			{ stateIndex: 130, lua: "SentientSystems_Resync()" },
		]);
		expect(logged.mock.calls.map(([line]) => String(line).replace(/^.*? {2}/, ""))).toEqual(["Core mod version is 0.1.0", "Player 0's turn started"]);
		expect(warned).not.toHaveBeenCalled();
	});

	test("passes each event to onEvent, so a resync starts the active turn", async () => {
		answer({
			"SentientSystems_GetVersion()": ["[SENTIENTSYSTEMS] CORE_VERSION 0.1.0"],
			"SentientSystems_Resync()": ["[SENTIENTSYSTEMS] AGENT_TURN 0"],
		});

		const onEvent = vi.fn();

		await onConnect(client, logger, noRun, { onEvent });

		expect(onEvent.mock.calls).toEqual([[{ type: "version", version: "0.1.0" }], [{ type: "turn", playerId: 0, again: false }]]);
	});

	// A run may start or stop while the version call waits.
	test("claims the seat for a run that goes on when the claim is sent", async () => {
		let isRunOn = false;

		game.onCommand = (_stateIndex, lua) => {
			isRunOn ||= lua === "SentientSystems_GetVersion()";

			return {};
		};

		await onConnect(client, logger, () => isRunOn);

		expect(game.commands.map(({ lua }) => lua)).toEqual(["SentientSystems_GetVersion()", "SentientSystems_SetSeatClaim(true)", "SentientSystems_Resync()"]);
	});

	test("logs only the version between turns, when the resync prints nothing", async () => {
		answer({ "SentientSystems_GetVersion()": ["[SENTIENTSYSTEMS] CORE_VERSION 0.1.0"] });

		await onConnect(client, logger, noRun);

		expect(logged).toHaveBeenCalledOnce();
		expect(warned).not.toHaveBeenCalled();
	});

	test("warns about a version line that doesn't parse", async () => {
		answer({ "SentientSystems_GetVersion()": ["[SENTIENTSYSTEMS] CORE_VERSION nil"] });

		await onConnect(client, logger, noRun);

		expect(warning()).toMatch(/^CORE_VERSION needs one version/);
	});

	test("warns when the core mod's state isn't loaded", async () => {
		game.states = [{ index: 0, name: "Main State" }];

		await onConnect(client, logger, noRun);

		expect(warning()).toMatch(/^The core mod's state SentientSystemsCore_UI isn't loaded\. Turn on Sentient Systems Core/);
	});

	test("warns when the game doesn't answer in time", async () => {
		game.onCommand = () => undefined;

		await onConnect(client, logger, noRun);

		expect(warning()).toMatch(/^The game didn't answer the core mod check in time/);
	});

	test("warns with the game's error when the call fails in Lua, and skips the resync", async () => {
		game.onCommand = () => ({ luaError: "attempt to call a nil value" });

		await onConnect(client, logger, noRun);

		expect(warning()).toBe("The core mod check failed in the game: attempt to call a nil value");
		expect(game.commands.map(({ lua }) => lua)).toEqual(["SentientSystems_GetVersion()"]);
	});

	test("warns when the resync fails after the version call works", async () => {
		game.onCommand = (_stateIndex, lua) => lua === "SentientSystems_Resync()"
			? { luaError: "attempt to index a nil value" }
			: { output: ["[SENTIENTSYSTEMS] CORE_VERSION 0.1.0"] };

		await onConnect(client, logger, noRun);

		expect(logged).toHaveBeenCalledWith(expect.stringMatching(/ {2}Core mod version is 0\.1\.0$/));
		expect(warning()).toBe("The core mod check failed in the game: attempt to index a nil value");
	});

	test("warns when the game drops the connection during the call", async () => {
		game.silentTags.add(Tag.Command);

		const done = onConnect(client, logger, noRun);

		await once(game, "frame");
		await game.dropClient();
		await done;

		expect(warning()).toBe("The core mod check failed: Disconnected from the tuner");
	});

	test("warns about a failure that isn't an Error", async () => {
		vi.spyOn(client, "lines").mockRejectedValue("boom");

		await onConnect(client, logger, noRun);

		expect(warning()).toBe("The core mod check failed: boom");
	});
});
