// Tests for preset/start.ts: the host and the wait for GAME_READY, through the
// fake game.

import { beforeEach, expect, test, vi } from "vitest";
import { Logger } from "../../src/log.js";
import { startPreset } from "../../src/preset/start.js";
import type { TunerClient } from "../../src/tuner/client.js";
import { type FakeGame, type FakeState, startGame } from "../tuner/fake-game.js";

const MENU = 24;
const CORE = 130;
const STATES: FakeState[] = [{ index: 0, name: "Main State" }, { index: MENU, name: "MainMenu" }, { index: CORE, name: "SentientSystemsCore_UI" }];

let game: FakeGame;
let client: TunerClient;
let logger: Logger;

beforeEach(async () => {
	({ game, client } = await startGame(STATES));
	logger = new Logger("error");
});

test("hosts with auto-start on, and waits for GAME_READY", async () => {
	const info = vi.spyOn(logger, "info");

	game.onCommand = () => {
		setTimeout(() => {
			void game.print(CORE, "[SENTIENTSYSTEMS] LOAD_READY");
			void game.print(CORE, "[SENTIENTSYSTEMS] GAME_READY 1");
		}, 5);

		return {};
	};

	expect(await startPreset(client, logger, 1000)).toBe(true);
	// Auto-start goes on before the host, so the loading screen needs no click.
	expect(game.commands.map(({ stateIndex, lua }) => [stateIndex, lua])).toEqual([[MENU, "Automation.SetAutoStartEnabled(true)\nNetwork.HostGame(ServerType.SERVER_TYPE_NONE)"]]);
	expect(info).toHaveBeenCalledWith("preset_started", "The game started on turn 1", { turn: 1 });
});

test("fails when GAME_READY doesn't come", async () => {
	const error = vi.spyOn(logger, "error");

	expect(await startPreset(client, logger, 20)).toBe(false);
	expect(error).toHaveBeenCalledWith("preset_failed", expect.stringMatching(/^The game didn't start within 0.02 s/));
});

test("fails when the host fails", async () => {
	const error = vi.spyOn(logger, "error");

	game.onCommand = () => ({ luaError: "attempt to index a nil value" });

	expect(await startPreset(client, logger, 1000)).toBe(false);
	expect(error).toHaveBeenCalledWith("preset_failed", expect.stringMatching(/^The game host failed in the game: /));
});
