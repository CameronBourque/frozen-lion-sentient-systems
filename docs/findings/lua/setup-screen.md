# Setup screen

Status: open. A mod's game parameter and game mode on the setup screen, the mode's icon, and the mode's value in game and after a reload are confirmed in a running game on Windows. So is a player parameter in the setup logic, with no control on the screen.

Whether a mod can add a game mode or a game parameter of its own to the setup screen with data alone, and whether in-game Lua can read the choice. Also whether a mod can add an option to each player slot.

A mod's Lua doesn't load in the front end, as [front-end.md](front-end.md#mod-lua-in-the-front-end) shows. The step that tested it is in [phase 4's done steps](../../roadmap/phase-4/done.md#setup-screen-game-mode).

## Questions

1. Can data alone add a choice to a slot's player-type dropdown? The single-player **Advanced Setup** shows no such dropdown.

## What we know now

- **A mod's front-end data loads.** The game's own `.modinfo` files use `UpdateDatabase` in `<FrontEndActions>`, and import no Lua. See [front-end.md](front-end.md#mod-lua-in-the-front-end). From game files, 2026-11-29.
- **How a game mode is defined.** `<game>\DLC\BarbarianClansMode\BarbarianClansMode.modinfo` loads `Data/BarbarianClansMode_ConfigData.xml` with an `UpdateDatabase` action in `<FrontEndActions>`. That file adds the following rows:
  - One `Parameters` row for each ruleset, with `Key1="Ruleset"` and `Key2` set to the ruleset.

    Each row has `ParameterId="GameMode_BarbarianClans"`, `Domain="bool"`, `DefaultValue="0"`, `ConfigurationGroup="Game"`, and `ConfigurationId="GAMEMODE_BARBARIAN_CLANS"`. It also has `NameArrayConfigurationId="GAMEMODES_ENABLED_NAMES"` and `GroupId="GameModes"`.
  - A `GameModeItems` row with `GameModeType="GAMEMODE_BARBARIAN_CLANS"`, `Name`, `Description`, `Portrait`, `Background`, `Icon`, and `SortIndex`.
  - `ParameterCriteria` and `ParameterDependencies` rows that hide the mode when `GAMEMODE_RANDOM` or `WORLD_BUILDER` is set to 1.

  From game files, 2026-12-20.
- **Single player by default.** The `Parameters` table in `<game>\Base\Assets\Configuration\Data\Schema\SetupParameters.sql` gives `SupportsSinglePlayer` a default of 1, so a row doesn't need the column to show in a single-player game. From game files, 2026-12-20.
- **A new mod may be on at once, or not.** After a restart, `Modding.GetInstalledMods()` in `MainMenu` listed a new local mod as enabled, with no click in **Additional Content**. Confirmed, 2026-12-20.

  A second new mod listed with `Enabled=false`, and its rows didn't load. `Modding.EnableMod(handle)` in `MainMenu` turned it on, and its rows loaded after the next restart. `EnableMod` returns no value. Confirmed, 2026-12-20.
- **A mod's rows reach the config database.** A mod's front-end `UpdateDatabase` action added its `Parameters` and `GameModeItems` rows. `DB.ConfigurationQuery` in `MainMenu` read them, and `Modding.log` showed `ModdingUpdateConfigurationDatabase - Loading` for the file. Confirmed, 2026-12-20.
- **The setup logic builds them.** After the [Play Now](front-end.md#game-setup) calls up to `GameSetup_RefreshParameters()`, the parameter list held the mod's game parameter in `GameOptions` and its game mode in `GameModes`.

  Both were visible and not read-only, with the value `false`. Confirmed, 2026-12-20.
- **Both show on the screen.** The mod's game parameter showed in the game options list of **Advanced Setup**.

  Its game mode showed in the **Game Modes** section of **Create Game**, as an icon with a checkbox, and as a plain checkbox in **Advanced Setup**. The names came from the mod's `UpdateText` action. Confirmed, 2026-12-20.
- **Where the checkbox icon comes from.** `AdvancedSetup.lua` in `<game>\Base\Assets\UI\FrontEnd\` sets each game mode checkbox's icon with `SetIcon("ICON_" .. parameter.ParameterId)`.

  The `GameModeItems` row's `Icon`, `Portrait`, and `Background` show only in the tooltip, through `OnGameModeMouseEnter`.

  From game files, 2026-12-20.
- **Icon names ignore case.** `IconManager:FindIconAtlas` in `MainMenu` found `ICON_GameMode_BarbarianClans` and `ICON_GAMEMODE_BARBARIANCLANS` in the same atlas, and the same for the Monopolies mode. Confirmed, 2026-12-20.
- **A mod's mode icon.** With no icon named `ICON_<ParameterId>`, the mode's icon on **Create Game** showed a question mark, and its tooltip showed the `GameModeItems` row's `Icon`.

  A front-end `UpdateIcons` action with an `IconTextureAtlases` row of the mod's own and an `IconDefinitions` row named `ICON_GAMEMODE_SENTIENTSYSTEMSTEST` replaced the question mark. Confirmed, 2026-12-20.
- **An icon can't use an atlas that loads later.** An `IconDefinitions` row that pointed at `ICON_ATLAS_BARBARIAN_CLANS_GAME_MODES` failed with `FOREIGN KEY constraint failed` in `Database.log`. `Modding.log` loaded the test mod's icons before `BarbarianClansMode_Icons_GameModes.xml`.

  An atlas row of the mod's own with `Filename="Barbarians"` loaded the same texture. Confirmed, 2026-12-20.
- **Front-end data needs a restart.** After a change to a front-end data file, `Modding.DisableMod` and `Modding.EnableMod` in `MainMenu` loaded nothing again, and `Modding.log` showed no new lines. A restart loaded the change. Confirmed, 2026-12-20.
- **The game reads the choice.** With the mode ticked on the screen and the parameter left alone, `GameConfiguration.GetValue` in `InGame` on turn 1 read the mode's `ConfigurationId` as `true` and the parameter's as `false`, both of type `boolean`. Confirmed, 2026-12-20.
- **A parameter left at its default is written.** The parameter that nobody touched read `false`, not `nil`, in game. The setup logic wrote `false` for it in `MainMenu` too. Confirmed, 2026-12-20.
- **The enabled names.** `GAMEMODES_ENABLED_NAMES` read as a table with one entry: a JSON string that holds the mode's `Name` tag and its text in each locale. Confirmed, 2026-12-20.
- **The choice saves with the game.** After a save, an exit to the main menu, and `GameConfiguration.SetToDefaults()`, `GetValue` for the mode returned no value. After `Network.LoadGame` of the save, it read `true` again in `InGame`, and the parameter read `false`. Confirmed, one reload, 2026-12-20.
- **Saving and loading from the tuner.** `Network.SaveGame` in `InGame` with `Name`, `Location = SaveLocations.LOCAL_STORAGE`, `Type = SaveTypes.SINGLE_PLAYER`, and `IsAutosave` and `IsQuicksave` false returned true, and wrote the file to `Saves\Single\`.

  `Network.LoadGame` in `MainMenu` with the same fields, `FileType = SaveFileTypes.GAME_STATE`, and `Directory = SaveDirectories.DEFAULT` loaded it. The game's own `Automation_StandardTests.lua` uses these fields. Confirmed, 2026-12-20.

- **A player parameter reaches the setup logic.** A front-end `UpdateDatabase` action loaded a `Parameters` row modeled on `PlayerDifficulty`, with `ConfigurationGroup="Player"`, `GroupId="PlayerOptions"`, `Domain="bool"`, and `DefaultValue="0"`.

  After the Play Now calls up to `GameSetup_RefreshParameters()`, `GetPlayerParameters(id).Parameters` held it for each of the six slots, visible, not read-only, with the value `false`. Confirmed, 2026-12-20.
- **The setup logic writes its default.** After the refresh, `PlayerConfigurations[id]:GetValue` in `MainMenu` read `false` for each slot. Confirmed, 2026-12-20.
- **No control on the screen.** **Advanced Setup** showed no control for the player parameter. Each player row has only a civilization pulldown, a leader pulldown, and a remove button. Confirmed, 2026-12-20.
- **Why it has no control.** `Player_UI_CreateParameter` in `<game>\Base\Assets\UI\FrontEnd\PlayerSetupLogic.lua` does nothing. A comment there says the UI makes the leader, team, and difficulty controls itself, and doesn't make them from the parameters. From game files, 2026-12-20.
- **No player-type dropdown in single player.** The player rows of the single-player **Advanced Setup** have no dropdown for human or computer. Confirmed, 2026-12-20.

## Method

1. Make a test mod in the user mods folder. In its `.modinfo`, add a `<FrontEndActions>` block with an `UpdateDatabase` action that loads a config XML, and an `UpdateText` action for its names.
2. In the config XML, add a game parameter with `GroupId="GameOptions"`, `Domain="bool"`, `ConfigurationGroup="Game"`, and a `ConfigurationId` of its own.
3. In the same file, add a game mode: one `Parameters` row for each ruleset with `GroupId="GameModes"` and `NameArrayConfigurationId="GAMEMODES_ENABLED_NAMES"`, and a `GameModeItems` row. Reuse the Barbarian Clans mode's `Portrait`, `Background`, and `Icon`.
4. Add an `UpdateIcons` action with an `IconTextureAtlases` row that loads the `Barbarians` texture, and an `IconDefinitions` row named `ICON_` and the mode's `ParameterId`.
5. Restart the game. Run Lua in `MainMenu` through a script under `packages/core/bridge/scripts/` that calls `TunerClient.run`. Check that `Modding.GetInstalledMods()` lists the mod, and that `DB.ConfigurationQuery` reads its rows.
6. Run the Play Now calls up to `GameSetup_RefreshParameters()`, and print each test parameter in `g_GameParameters.Parameters`. Then call `ReleasePlayerParameters()` and `HideGameSetup()`.
7. Open **Single Player**, then **Create Game**, then **Advanced Setup**. Check that both options show, and that the mode's icon on **Create Game** isn't a question mark.

   Print `IconManager:FindIconAtlas` for the icon name in `MainMenu`. Tick the mode, leave the parameter alone, and start the game.
8. In `InGame` on turn 1, print `GameConfiguration.GetValue` for each `ConfigurationId` and for `GAMEMODES_ENABLED_NAMES`.
9. Save with `Network.SaveGame`, and exit with `Events.ExitToMainMenu()`. In `MainMenu`, call `GameConfiguration.SetToDefaults()`, turn auto-start on, and load the save with `Network.LoadGame`. Print the values again in `InGame`.
10. Delete the test mod, the save, and the script.

For the player parameter:

1. Make a second test mod with a front-end `UpdateDatabase` action that loads a `Parameters` row like `PlayerDifficulty` in `<game>\Base\Assets\Configuration\Data\SetupParameters.xml`, with `Domain="bool"` and a `ConfigurationId` of its own.
2. Restart the game. If `Modding.GetInstalledMods()` lists the mod as off, call `Modding.EnableMod` with its handle, and restart again.
3. Run the Play Now calls up to `GameSetup_RefreshParameters()`. For each ID in `GameConfiguration.GetParticipatingPlayerIDs()`, print the parameter in `GetPlayerParameters(id).Parameters`, and `PlayerConfigurations[id]:GetValue` for its `ConfigurationId`.
4. Open **Advanced Setup**, and look for a control in each player row.

## Results

Read in `InGame` on turn 1, with the mode ticked on the screen and the parameter left alone:

| Config ID | After the start | After the reload |
| --- | --- | --- |
| `GAMEMODE_SENTIENT_SYSTEMS_TEST`, the mod's game mode | `true` | `true` |
| `SENTIENT_SYSTEMS_TEST_OPTION`, the mod's game parameter | `false` | `false` |
| `GAMEMODE_BARBARIAN_CLANS`, not ticked | `false` | `false` |

The reloaded game answered in `InGame` within 8 s of the load call.

Date checked: running game on Windows on 2026-12-20, and the game files on 2026-11-29 and 2026-12-20.
