# Setup screen

Status: open. A mod's game mode on the setup screen, and its value in game and after a reload, are confirmed in a running game on Windows. The checkbox icon's source is read from the game files.

Whether a mod can add a game mode or a game parameter of its own to the setup screen with data alone, and whether in-game Lua can read the choice. A mod's Lua doesn't load in the front end, as [front-end.md](front-end.md#mod-lua-in-the-front-end) shows. The step that needs this is in [setup-screen-game-mode.md](../../roadmap/phase-4/setup-screen-game-mode.md).

## Questions

1. Does a game parameter with `GroupId="GameOptions"` show in the game options list on the **Advanced Setup** screen? The setup logic builds it as visible, as [the setup logic](#what-we-know-now) shows, but nobody has looked at the screen for it.
2. Does an `IconDefinitions` row named `ICON_<ParameterId>`, added with a front-end `UpdateIcons` action, replace the question mark on the mode's checkbox?

## What we know now

- **A mod's front-end data loads.** The game's own `.modinfo` files use `UpdateDatabase` in `<FrontEndActions>`, and import no Lua. See [front-end.md](front-end.md#mod-lua-in-the-front-end). From game files, 2026-11-29.
- **How a game mode is defined.** `<game>\DLC\BarbarianClansMode\BarbarianClansMode.modinfo` loads `Data/BarbarianClansMode_ConfigData.xml` with an `UpdateDatabase` action in `<FrontEndActions>`. That file adds the following rows:
  - One `Parameters` row for each ruleset, with `Key1="Ruleset"` and `Key2` set to the ruleset.

    Each row has `ParameterId="GameMode_BarbarianClans"`, `Domain="bool"`, `DefaultValue="0"`, `ConfigurationGroup="Game"`, and `ConfigurationId="GAMEMODE_BARBARIAN_CLANS"`. It also has `NameArrayConfigurationId="GAMEMODES_ENABLED_NAMES"` and `GroupId="GameModes"`.
  - A `GameModeItems` row with `GameModeType="GAMEMODE_BARBARIAN_CLANS"`, `Name`, `Description`, `Portrait`, `Background`, `Icon`, and `SortIndex`.
  - `ParameterCriteria` and `ParameterDependencies` rows that hide the mode when `GAMEMODE_RANDOM` or `WORLD_BUILDER` is set to 1.

  From game files, 2026-12-20.
- **Single player by default.** The `Parameters` table in `<game>\Base\Assets\Configuration\Data\Schema\SetupParameters.sql` gives `SupportsSinglePlayer` a default of 1, so a row doesn't need the column to show in a single-player game. From game files, 2026-12-20.
- **A new mod is on at once.** After a restart, `Modding.GetInstalledMods()` in `MainMenu` listed a new local mod as enabled, with no click in **Additional Content**. Confirmed, 2026-12-20.
- **A mod's rows reach the config database.** A mod's front-end `UpdateDatabase` action added its `Parameters` and `GameModeItems` rows. `DB.ConfigurationQuery` in `MainMenu` read them, and `Modding.log` showed `ModdingUpdateConfigurationDatabase - Loading` for the file. Confirmed, 2026-12-20.
- **The setup logic builds them.** After the [Play Now](front-end.md#game-setup) calls up to `GameSetup_RefreshParameters()`, the parameter list held the mod's game parameter in `GameOptions` and its game mode in `GameModes`.

  Both were visible and not read-only, with the value `false`. Confirmed, 2026-12-20.
- **The mode shows on the screen.** The mod's game mode showed in the game modes section of **Advanced Setup**, with its name from the mod's `UpdateText` action. Its checkbox showed a question mark in place of an icon. Confirmed, 2026-12-20.
- **Where the checkbox icon comes from.** `AdvancedSetup.lua` in `<game>\Base\Assets\UI\FrontEnd\` sets each game mode checkbox's icon with `SetIcon("ICON_" .. parameter.ParameterId)`.

  The `GameModeItems` row's `Icon`, `Portrait`, and `Background` show only in the tooltip, through `OnGameModeMouseEnter`.

  The Barbarian Clans mode's icon is `ICON_GAMEMODE_BARBARIANCLANS`, which matches `ICON_GameMode_BarbarianClans` only when case is ignored. From game files, 2026-12-20.
- **The game reads the choice.** With the mode ticked on the screen and the parameter left alone, `GameConfiguration.GetValue` in `InGame` on turn 1 read the mode's `ConfigurationId` as `true` and the parameter's as `false`, both of type `boolean`. Confirmed, 2026-12-20.
- **A parameter left at its default is written.** The parameter that nobody touched read `false`, not `nil`, in game. The setup logic wrote `false` for it in `MainMenu` too. Confirmed, 2026-12-20.
- **The enabled names.** `GAMEMODES_ENABLED_NAMES` read as a table with one entry: a JSON string that holds the mode's `Name` tag and its text in each locale. Confirmed, 2026-12-20.
- **The choice saves with the game.** After a save, an exit to the main menu, and `GameConfiguration.SetToDefaults()`, `GetValue` for the mode returned no value. After `Network.LoadGame` of the save, it read `true` again in `InGame`, and the parameter read `false`. Confirmed, one reload, 2026-12-20.
- **Saving and loading from the tuner.** `Network.SaveGame` in `InGame` with `Name`, `Location = SaveLocations.LOCAL_STORAGE`, `Type = SaveTypes.SINGLE_PLAYER`, and `IsAutosave` and `IsQuicksave` false returned true, and wrote the file to `Saves\Single\`.

  `Network.LoadGame` in `MainMenu` with the same fields, `FileType = SaveFileTypes.GAME_STATE`, and `Directory = SaveDirectories.DEFAULT` loaded it. The game's own `Automation_StandardTests.lua` uses these fields. Confirmed, 2026-12-20.

## Method

1. Make a test mod in the user mods folder. In its `.modinfo`, add a `<FrontEndActions>` block with an `UpdateDatabase` action that loads a config XML, and an `UpdateText` action for its names.
2. In the config XML, add a game parameter with `GroupId="GameOptions"`, `Domain="bool"`, `ConfigurationGroup="Game"`, and a `ConfigurationId` of its own.
3. In the same file, add a game mode: one `Parameters` row for each ruleset with `GroupId="GameModes"` and `NameArrayConfigurationId="GAMEMODES_ENABLED_NAMES"`, and a `GameModeItems` row. Reuse the Barbarian Clans mode's `Portrait`, `Background`, and `Icon`.
4. Restart the game. Run Lua in `MainMenu` through a script under `packages/core/bridge/scripts/` that calls `TunerClient.run`. Check that `Modding.GetInstalledMods()` lists the mod, and that `DB.ConfigurationQuery` reads its rows.
5. Run the Play Now calls up to `GameSetup_RefreshParameters()`, and print each test parameter in `g_GameParameters.Parameters`. Then call `ReleasePlayerParameters()` and `HideGameSetup()`.
6. Open **Single Player**, then **Create Game**, then **Advanced Setup**. Check that both options show. Tick the mode, leave the parameter alone, and start the game.
7. In `InGame` on turn 1, print `GameConfiguration.GetValue` for each `ConfigurationId` and for `GAMEMODES_ENABLED_NAMES`.
8. Save with `Network.SaveGame`, and exit with `Events.ExitToMainMenu()`. In `MainMenu`, call `GameConfiguration.SetToDefaults()`, turn auto-start on, and load the save with `Network.LoadGame`. Print the values again in `InGame`.
9. Delete the test mod, the save, and the script.

## Results

Read in `InGame` on turn 1, with the mode ticked on the screen and the parameter left alone:

| Config ID | After the start | After the reload |
| --- | --- | --- |
| `GAMEMODE_SENTIENT_SYSTEMS_TEST`, the mod's game mode | `true` | `true` |
| `SENTIENT_SYSTEMS_TEST_OPTION`, the mod's game parameter | `false` | `false` |
| `GAMEMODE_BARBARIAN_CLANS`, not ticked | `false` | `false` |

The reloaded game answered in `InGame` within 8 s of the load call.

Date checked: running game on Windows on 2026-12-20, and the game files on 2026-11-29 and 2026-12-20.
