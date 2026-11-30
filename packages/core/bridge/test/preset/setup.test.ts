// Tests for preset/setup.ts: the setup Lua, its read-back, and the setup from
// the main menu, through the fake game.

import { beforeEach, describe, expect, test, vi } from "vitest";
import { Logger } from "../../src/log.js";
import { connectToGame, findMismatches, setUpGame, setupLua, waitForState } from "../../src/preset/setup.js";
import type { Preset } from "../../src/presets.js";
import { TunerClient } from "../../src/tuner/client.js";
import { FakeGame, type FakeState, startGame } from "../tuner/fake-game.js";

const MENU = 24;
const MAIN_MENU: FakeState[] = [{ index: 0, name: "Main State" }, { index: MENU, name: "MainMenu" }];
const BOOTING: FakeState[] = [{ index: 0, name: "Main State" }];

const PRESET: Preset = {
	map: { MAP_SCRIPT: "Pangaea.lua", MAP_SIZE: "MAPSIZE_DUEL", RANDOM_SEED: 11 },
	game: { RULESET: "RULESET_EXPANSION_2", GAME_HANDICAP: "DIFFICULTY_SETTLER", GAME_SPEED_TYPE: "GAMESPEED_ONLINE", GAME_SYNC_RANDOM_SEED: 10, CITY_STATE_COUNT: 0, GAME_NO_BARBARIANS: true },
	players: { agents: 1, ais: 1 },
};

let logger: Logger;

beforeEach(() => {
	logger = new Logger("error");
});

describe("setupLua", () => {
	const lines = setupLua(PRESET).split("\n");

	test("writes each value after RULESET is cleared, and before the refresh", () => {
		const cleared = lines.indexOf("GameConfiguration.SetValue(\"RULESET\", nil)");
		const refresh = lines.indexOf("GameSetup_RefreshParameters()");
		const write = lines.indexOf("MapConfiguration.SetValue(\"MAP_SCRIPT\", \"Pangaea.lua\")");

		expect(lines[0]).toBe("GameConfiguration.SetToDefaults()");
		expect(cleared).toBeLessThan(write);
		expect(write).toBeLessThan(refresh);
	});

	test("hashes type names that the game stores as hashes", () => {
		expect(lines).toContain("MapConfiguration.SetValue(\"MAP_SIZE\", DB.MakeHash(\"MAPSIZE_DUEL\"))");
		expect(lines).toContain("GameConfiguration.SetValue(\"RULESET\", \"RULESET_EXPANSION_2\")");
		expect(lines).toContain("GameConfiguration.SetValue(\"GAME_NO_BARBARIANS\", true)");
	});

	test("writes the city-state count again after the refresh resets it", () => {
		const writes = lines.flatMap((line, index) => line === "GameConfiguration.SetValue(\"CITY_STATE_COUNT\", 0)" ? [index] : []);

		expect(writes).toHaveLength(2);
		expect(writes[1]).toBeGreaterThan(lines.indexOf("HideGameSetup()"));
		expect(lines.filter((line) => line.startsWith("MapConfiguration.SetValue(\"MAP_SIZE\""))).toHaveLength(1);
	});

	test("reads back each value and the player count", () => {
		expect(lines).toContain("print(\"MAP_SIZE\\t\" .. tostring(DB.MakeHash(\"MAPSIZE_DUEL\")) .. \"\\t\" .. tostring(MapConfiguration.GetValue(\"MAP_SIZE\")))");
		expect(lines).toContain("print(\"PLAYERS\\t\" .. tostring(2) .. \"\\t\" .. tostring(GameConfiguration.GetParticipatingPlayerCount()))");
	});

	test("gives each player the game's difficulty, and reads it back", () => {
		expect(lines).toContain("\tPlayerConfigurations[id]:SetHandicapTypeID(DB.MakeHash(\"DIFFICULTY_SETTLER\"))");
		expect(lines).toContain("\tprint(\"HANDICAP_TYPE_ID \" .. id .. \"\\t\" .. tostring(DB.MakeHash(\"DIFFICULTY_SETTLER\")) .. \"\\t\" .. tostring(PlayerConfigurations[id]:GetHandicapTypeID()))");
	});

	test("doesn't host the game", () => {
		expect(lines.join("\n")).not.toContain("Network.HostGame");
	});
});

describe("findMismatches", () => {
	test("lists only the values the game changed", () => {
		expect(findMismatches(["RANDOM_SEED\t11\t11", "CITY_STATE_COUNT\t0\t2"])).toEqual([{ id: "CITY_STATE_COUNT", written: "0", read: "2" }]);
	});

	test("skips the game's own prints, which have no tab", () => {
		expect(findMismatches(["Building Headless Game Setup", "PLAYERS\t2\t2"])).toEqual([]);
	});

	test("counts a read-back line that doesn't split in three", () => {
		expect(findMismatches(["PLAYERS\t2"])).toEqual([{ id: "PLAYERS", written: "2", read: "" }]);
	});
});

describe("waitForState", () => {
	test("waits until the state is up", async () => {
		const { game, client } = await startGame(BOOTING);
		let polls = 0;
		const listStates = client.listStates.bind(client);

		vi.spyOn(client, "listStates").mockImplementation(() => {
			polls += 1;

			if (polls === 3) {
				game.states = MAIN_MENU;
			}

			return listStates();
		});

		expect(await waitForState(client, "MainMenu", 1000, 1)).toBe(true);
		expect(polls).toBe(3);
	});

	test("gives up after the wait, and counts a failed list as not up", async () => {
		const { client } = await startGame(BOOTING);

		vi.spyOn(client, "listStates").mockRejectedValueOnce(new Error("no reply"));

		expect(await waitForState(client, "MainMenu", 20, 1)).toBe(false);
	});
});

describe("connectToGame", () => {
	test("connects to a game that answers", async () => {
		const game = await FakeGame.start();
		const client = new TunerClient({ port: game.port });

		expect(await connectToGame(client, logger, 1000)).toBe(true);
		client.close();
		await game.close();
	});

	test("fails when nothing answers", async () => {
		// Port 9 is the discard port, which nothing on a test machine serves.
		const client = new TunerClient({ port: 9, retryDelayMs: 5 });
		const error = vi.spyOn(logger, "error");

		expect(await connectToGame(client, logger, 30)).toBe(false);
		expect(error).toHaveBeenCalledWith("preset_failed", expect.stringMatching(/^The game didn't answer within 0.03 s/));
		client.close();
	});
});

describe("setUpGame", () => {
	let game: FakeGame;
	let client: TunerClient;

	// Answers the mod check with enabled, and the setup with the lines.
	async function startMenu(enabled: string, setupLines: string[]): Promise<void> {
		({ game, client } = await startGame(MAIN_MENU));
		game.onCommand = (_, lua) => ({ output: lua.includes("Modding.IsModEnabled") ? [enabled] : lua.includes("HideGameSetup") ? setupLines : [] });
	}

	test("sets up the game and logs no warning when every value stays", async () => {
		await startMenu("true", ["RANDOM_SEED\t11\t11", "PLAYERS\t2\t2"]);
		const warn = vi.spyOn(logger, "warn");
		const info = vi.spyOn(logger, "info");

		expect(await setUpGame(client, logger, PRESET, 100, 1)).toBe(true);
		expect(warn).not.toHaveBeenCalled();
		expect(info).toHaveBeenCalledWith("preset_set_up", "Set up the game with 0 values changed", { mismatches: 0 });
		expect(game.commands.some(({ lua }) => lua.includes("AutoSaveFrequency"))).toBe(false);
	});

	test("warns about a value the game changed, and about the core mod being off", async () => {
		await startMenu("false", ["CITY_STATE_COUNT\t0\t2"]);
		const warn = vi.spyOn(logger, "warn");

		expect(await setUpGame(client, logger, PRESET, 100, 1)).toBe(true);
		expect(warn).toHaveBeenCalledWith("core_mod_off", expect.stringMatching(/^Sentient Systems Core is off/));
		expect(warn).toHaveBeenCalledWith("preset_mismatch", "The game changed CITY_STATE_COUNT from 0 to 2 in the setup", { id: "CITY_STATE_COUNT", written: "0", read: "2" });
	});

	test("sets the autosave options and saves them", async () => {
		await startMenu("true", []);
		const info = vi.spyOn(logger, "info");

		await setUpGame(client, logger, { ...PRESET, autosave: { frequency: 1, keepCount: 999999 } }, 100, 1);

		const autosave = game.commands.find(({ lua }) => lua.includes("AutoSaveFrequency"))?.lua;

		expect(autosave?.split("\n")).toEqual([
			"Options.SetUserOption(\"Gameplay\", \"AutoSaveFrequency\", 1)",
			"Options.SetUserOption(\"Gameplay\", \"AutoSaveKeepCount\", 999999)",
			"Options.SaveOptions()",
		]);
		expect(info).toHaveBeenCalledWith("autosave_set", "Set autosaves to every 1 turns, keeping 999999", { frequency: 1, keepCount: 999999 });
	});

	test("fails when the main menu doesn't come up", async () => {
		({ client } = await startGame(BOOTING));
		const error = vi.spyOn(logger, "error");

		expect(await setUpGame(client, logger, PRESET, 10, 1)).toBe(false);
		expect(error).toHaveBeenCalledWith("preset_failed", "The main menu didn't come up within 0.01 s");
	});

	test("fails when the setup Lua fails", async () => {
		({ game, client } = await startGame(MAIN_MENU));
		game.onCommand = () => ({ luaError: "attempt to call a nil value" });
		const error = vi.spyOn(logger, "error");

		expect(await setUpGame(client, logger, PRESET, 100, 1)).toBe(false);
		expect(error).toHaveBeenCalledWith("preset_failed", expect.stringMatching(/^The game setup failed in the game: /));
	});
});
