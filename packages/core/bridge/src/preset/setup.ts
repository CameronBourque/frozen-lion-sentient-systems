// Sets up a game from a test preset in the MainMenu state, with the Play Now
// calls and the preset's values written before the refresh.
// docs/findings/lua/front-end.md#game-setup has the calls.

import { once } from "node:events";
import { setTimeout as sleep } from "node:timers/promises";
import { explainFailure } from "../errors.js";
import type { Logger } from "../log.js";
import type { Preset } from "../presets.js";
import type { TunerClient } from "../tuner/client.js";

export const MENU_STATE = "MainMenu";

// The id in packages/core/mod/SentientSystemsCore.modinfo.
export const CORE_MOD_ID = "5D4B5856-E71F-492C-A434-A0938AF49451";

export const MENU_WAIT_MS = 120_000;

export const CONNECT_WAIT_MS = 30_000;

const POLL_MS = 1000;

type SettingID = keyof Preset["map"] | keyof Preset["game"];

// Each setting's configuration, from its ConfigurationGroup in the game's
// SetupParameters.xml, and whether the game stores it as a hash. A setting
// that the refresh resets is written again after it. MapSize_ValueChanged in
// GameSetupLogic.lua writes the map size's default city-state count.
const SETTINGS: Record<SettingID, { config: "MapConfiguration" | "GameConfiguration"; hash: boolean; again?: true }> = {
	MAP_SCRIPT: { config: "MapConfiguration", hash: false },
	MAP_SIZE: { config: "MapConfiguration", hash: true },
	RANDOM_SEED: { config: "MapConfiguration", hash: false },
	RULESET: { config: "GameConfiguration", hash: false },
	GAME_HANDICAP: { config: "GameConfiguration", hash: true },
	GAME_SPEED_TYPE: { config: "GameConfiguration", hash: true },
	GAME_SYNC_RANDOM_SEED: { config: "GameConfiguration", hash: false },
	CITY_STATE_COUNT: { config: "GameConfiguration", hash: false, again: true },
	GAME_NO_BARBARIANS: { config: "GameConfiguration", hash: false },
	GAME_REALISM: { config: "GameConfiguration", hash: false },
};

// The read-back line for the player count, which no setting writes.
const PLAYER_COUNT = "PLAYERS";

// JSON gives a Lua string for a type name, with the quotes escaped.
function luaValue(value: string | number | boolean, hash: boolean): string {
	const literal = typeof value === "string" ? JSON.stringify(value) : String(value);

	return hash ? `DB.MakeHash(${literal})` : literal;
}

// A read-back line: its name, the value written, and the value the game kept,
// split by tabs.
function readBack(name: string, written: string, read: string): string {
	return `print(${JSON.stringify(`${name}\t`)} .. tostring(${written}) .. "\\t" .. tostring(${read}))`;
}

// The Play Now calls from OnStateTransition in MainMenu.lua, without
// Network.HostGame. Each value is written after RULESET is cleared, so the
// preset's ruleset wins. Each player's own difficulty defaults to Prince, so
// it gets the game's difficulty after the refresh. Then each value prints a
// read-back line.
export function setupLua(preset: Preset): string {
	const settings = Object.entries({ ...preset.map, ...preset.game }).map(([id, value]) => {
		const { config, hash, again } = SETTINGS[id as SettingID];

		return { id, config, again, value: luaValue(value, hash) };
	});
	const write = ({ id, config, value }: typeof settings[number]) => `${config}.SetValue("${id}", ${value})`;
	const handicap = luaValue(preset.game.GAME_HANDICAP, true);

	return [
		"GameConfiguration.SetToDefaults()",
		"GameConfiguration.SetValue(\"RULESET\", nil)",
		...settings.map(write),
		"BuildHeadlessGameSetup()",
		"RebuildPlayerParameters(true)",
		"GameSetup_RefreshParameters()",
		"ReleasePlayerParameters()",
		"HideGameSetup()",
		...settings.filter(({ again }) => again).map(write),
		...settings.map(({ id, config, value }) => readBack(id, value, `${config}.GetValue("${id}")`)),
		readBack(PLAYER_COUNT, String(preset.players.agents + preset.players.ais), "GameConfiguration.GetParticipatingPlayerCount()"),
		"for _, id in ipairs(GameConfiguration.GetParticipatingPlayerIDs()) do",
		`\tPlayerConfigurations[id]:SetHandicapTypeID(${handicap})`,
		`\tprint("HANDICAP_TYPE_ID " .. id .. "\\t" .. tostring(${handicap}) .. "\\t" .. tostring(PlayerConfigurations[id]:GetHandicapTypeID()))`,
		"end",
	].join("\n");
}

export interface Mismatch {
	id: string;
	written: string;
	read: string;
}

// Returns the settings whose value the game didn't keep, from the read-back
// lines that setupLua prints. The game prints lines of its own in the setup,
// which have no tab. A read-back line that doesn't split in three is a
// mismatch too.
export function findMismatches(lines: string[]): Mismatch[] {
	return lines
		.filter((line) => line.includes("\t"))
		.map((line) => line.split("\t"))
		.filter((parts) => parts.length !== 3 || parts[1] !== parts[2])
		.map(([id = "", written = "", read = ""]) => ({ id, written, read }));
}

// Connects the client, and returns false when the game doesn't answer in
// time. A request waits for the handshake with no timeout, so without this a
// script hangs when the game isn't running.
export async function connectToGame(client: TunerClient, logger: Logger, waitMs = CONNECT_WAIT_MS): Promise<boolean> {
	const connected = once(client, "connected", { signal: AbortSignal.timeout(waitMs) });

	client.connect();

	try {
		await connected;

		return true;
	} catch {
		logger.error("preset_failed", `The game didn't answer within ${waitMs / 1000} s. Start the game with its tuner on, then run the preset again`);

		return false;
	}
}

// Returns true once the state is up, or false after the wait. A game that
// doesn't answer yet, such as during the boot, counts as not up.
export async function waitForState(client: TunerClient, name: string, waitMs = MENU_WAIT_MS, pollMs = POLL_MS): Promise<boolean> {
	const deadline = Date.now() + waitMs;

	for (;;) {
		try {
			if ((await client.listStates()).some((state) => state.name === name)) {
				return true;
			}
		} catch {
			// Not up yet. The next poll tries again.
		}

		if (Date.now() >= deadline) {
			return false;
		}

		await sleep(pollMs);
	}
}

// Without the core mod, the game starts with no agent, so the bridge has no
// player to play.
async function checkCoreMod(client: TunerClient, logger: Logger): Promise<void> {
	const { lines } = await client.run(MENU_STATE, `print(tostring(Modding.IsModEnabled("${CORE_MOD_ID}")))`);

	if (lines.join("") !== "true") {
		logger.warn("core_mod_off", "Sentient Systems Core is off in Additional Content, so the game will have no agent. Turn it on, then run the preset again");
	}
}

async function setAutosave(client: TunerClient, logger: Logger, autosave: NonNullable<Preset["autosave"]>): Promise<void> {
	await client.run(MENU_STATE, [
		`Options.SetUserOption("Gameplay", "AutoSaveFrequency", ${autosave.frequency})`,
		`Options.SetUserOption("Gameplay", "AutoSaveKeepCount", ${autosave.keepCount})`,
		"Options.SaveOptions()",
	].join("\n"));
	logger.info("autosave_set", `Set autosaves to every ${autosave.frequency} turns, keeping ${autosave.keepCount}`, { ...autosave });
}

// Sets up the game from the main menu, and warns about each value the game
// didn't keep. Returns false when the setup couldn't run.
export async function setUpGame(client: TunerClient, logger: Logger, preset: Preset, waitMs = MENU_WAIT_MS, pollMs = POLL_MS): Promise<boolean> {
	if (!await waitForState(client, MENU_STATE, waitMs, pollMs)) {
		logger.error("preset_failed", `The main menu didn't come up within ${waitMs / 1000} s`);

		return false;
	}

	try {
		await checkCoreMod(client, logger);

		if (preset.autosave) {
			await setAutosave(client, logger, preset.autosave);
		}

		const { lines } = await client.run(MENU_STATE, setupLua(preset));
		const mismatches = findMismatches(lines);

		mismatches.forEach(({ id, written, read }) => logger.warn("preset_mismatch", `The game changed ${id} from ${written} to ${read} in the setup`, { id, written, read }));
		logger.info("preset_set_up", `Set up the game with ${mismatches.length} values changed`, { mismatches: mismatches.length });

		return true;
	} catch (error) {
		logger.error("preset_failed", explainFailure(error, "game setup"));

		return false;
	}
}
