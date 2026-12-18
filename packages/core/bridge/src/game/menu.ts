// Menu steps: docs/design/core/bridge/game-client.md#menu-steps

import type { Preset } from "../presets.js";
import { type TunerClient, TunerMissingStateError } from "../tuner/client.js";

const MENU_STATE = "MainMenu";

// The terms states exist only while their screen is up.
const COPYRIGHT_STATE = "IntroScreen";

const LEGAL_STATE = "My2K";

// The id in packages/core/mod/SentientSystemsCore.modinfo.
const CORE_MOD_ID = "5D4B5856-E71F-492C-A434-A0938AF49451";

type SettingID = keyof Preset["map"] | keyof Preset["game"];

// again: the refresh resets it, as MapSize_ValueChanged does city-states.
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

const PLAYER_COUNT = "PLAYERS";

// The mod turns auto-start off at LoadScreenClose, so the next load waits.
const HOST_LUA = [
	"Automation.SetAutoStartEnabled(true)",
	"Network.HostGame(ServerType.SERVER_TYPE_NONE)",
].join("\n");

// A saved accept fires by itself, so AcceptEULA would fire it twice.
const ACCEPT_COPYRIGHT = `
local version = UI.GetAppVersion()
if version ~= "" and Options.GetUserOption("Interface", "CopyrightAccept") == version then
	print("saved")
	return
end
AcceptEULA()
print("accepted")
`;

// Only OnReturn returns My2K.lua's dialog data, and it closes the dialog.
const ACCEPT_LEGAL = `
if ContextPtr:IsHidden() then
	print("hidden")
	return
end
local data = OnReturn()
if data == nil or data.documents == nil then
	print("other")
	return
end
local agree = { AgreeCount = #data.documents }
for i, document in ipairs(data.documents) do
	agree[i] = document.ID
end
if FiraxisLive.My2KLegalResponse(agree) then
	print("accepted")
	return
end
ShowLegalDialog(data)
print("refused")
`;

export interface Mismatch {
	id: string;
	written: string;
	read: string;
}

// JSON gives a Lua string for a type name, with the quotes escaped.
function luaValue(value: string | number | boolean, hash: boolean): string {
	const literal = typeof value === "string" ? JSON.stringify(value) : String(value);

	return hash ? `DB.MakeHash(${literal})` : literal;
}

function readBack(name: string, written: string, read: string): string {
	return `print(${JSON.stringify(`${name}\t`)} .. tostring(${written}) .. "\\t" .. tostring(${read}))`;
}

// After RULESET clears, so the preset's ruleset wins; difficulty after.
function setupLua(preset: Preset): string {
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

// The game's own lines have no tab; a line not in three parts mismatches.
function findMismatches(lines: string[]): Mismatch[] {
	return lines
		.filter((line) => line.includes("\t"))
		.map((line) => line.split("\t"))
		.filter((parts) => parts.length !== 3 || parts[1] !== parts[2])
		.map(([id = "", written = "", read = ""]) => ({ id, written, read }));
}

// The steps that set up and start a game from the front end.
export class GameMenu {
	constructor(private readonly tuner: TunerClient) {}

	// A game that doesn't answer yet, as during the boot, isn't up.
	async isUp(): Promise<boolean> {
		try {
			return (await this.tuner.listStates()).some((state) => state.name === MENU_STATE);
		} catch {
			return false;
		}
	}

	async coreModOn(): Promise<boolean> {
		const { lines } = await this.tuner.run(MENU_STATE, `print(tostring(Modding.IsModEnabled("${CORE_MOD_ID}")))`);

		return lines.join("") === "true";
	}

	async setAutosave(autosave: NonNullable<Preset["autosave"]>): Promise<void> {
		await this.tuner.run(MENU_STATE, [
			`Options.SetUserOption("Gameplay", "AutoSaveFrequency", ${autosave.frequency})`,
			`Options.SetUserOption("Gameplay", "AutoSaveKeepCount", ${autosave.keepCount})`,
			"Options.SaveOptions()",
		].join("\n"));
	}

	// Returns each value the game changed from the preset's.
	async setUp(preset: Preset): Promise<Mismatch[]> {
		return findMismatches((await this.tuner.run(MENU_STATE, setupLua(preset))).lines);
	}

	async host(): Promise<void> {
		await this.tuner.run(MENU_STATE, HOST_LUA);
	}

	// "closed" when the screen isn't up; else "saved" or "accepted".
	acceptCopyright(): Promise<string> {
		return this.reply(COPYRIGHT_STATE, ACCEPT_COPYRIGHT);
	}

	// "closed", "hidden", "other", "accepted", or "refused".
	acceptLegal(): Promise<string> {
		return this.reply(LEGAL_STATE, ACCEPT_LEGAL);
	}

	// A missing state means the screen isn't up, which isn't a failure.
	private async reply(state: string, lua: string): Promise<string> {
		try {
			return (await this.tuner.run(state, lua)).lines.join("");
		} catch (error) {
			if (error instanceof TunerMissingStateError) {
				return "closed";
			}

			throw error;
		}
	}
}
