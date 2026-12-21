# Setup screen

Status: open. How the game's own game modes reach the setup screen is read from the game files. Nothing is tested in a running game yet.

Whether a mod can add a game mode or a game parameter of its own to the setup screen with data alone, and whether in-game Lua can read the choice. A mod's Lua doesn't load in the front end, as [front-end.md](front-end.md#mod-lua-in-the-front-end) shows. The step that needs this is in [setup-screen-game-mode.md](../../roadmap/phase-4/setup-screen-game-mode.md).

## Questions

1. Does a game parameter that a mod adds with a front-end `UpdateDatabase` action show on the setup screen?
2. Does a row with `GroupId="GameModes"` and a matching `GameModeItems` row show in the setup screen's game modes section? Which of the `GameModeItems` columns does the screen need, such as `Portrait`, `Background`, and `Icon`?
3. Does the row show in a single-player game with only `Key1="Ruleset"` rows, or does it need other columns, such as `SupportsSinglePlayer`?
4. Does `GameConfiguration.GetValue` with the row's `ConfigurationId` read the choice in `InGame` on turn 1?
5. Does it read the same value after a save and a reload?
6. Does the value read the same when the option is left at its default and never touched on the screen?

## What we know now

- **A mod's front-end data loads.** The game's own `.modinfo` files use `UpdateDatabase` in `<FrontEndActions>`, and import no Lua. See [front-end.md](front-end.md#mod-lua-in-the-front-end). From game files, 2026-11-29.
- **How a game mode is defined.** `<game>\DLC\BarbarianClansMode\BarbarianClansMode.modinfo` loads `Data/BarbarianClansMode_ConfigData.xml` with an `UpdateDatabase` action in `<FrontEndActions>`. That file adds the following rows:
  - One `Parameters` row for each ruleset, with `Key1="Ruleset"` and `Key2` set to the ruleset.

    Each row has `ParameterId="GameMode_BarbarianClans"`, `Domain="bool"`, `DefaultValue="0"`, `ConfigurationGroup="Game"`, and `ConfigurationId="GAMEMODE_BARBARIAN_CLANS"`. It also has `NameArrayConfigurationId="GAMEMODES_ENABLED_NAMES"` and `GroupId="GameModes"`.
  - A `GameModeItems` row with `GameModeType="GAMEMODE_BARBARIAN_CLANS"`, `Name`, `Description`, `Portrait`, `Background`, `Icon`, and `SortIndex`.
  - `ParameterCriteria` and `ParameterDependencies` rows that hide the mode when `GAMEMODE_RANDOM` or `WORLD_BUILDER` is set to 1.

  From game files, 2026-12-20.
- **How the setup screen finds a game mode.** `GameSetupLogic.lua` in `<game>\Base\Assets\UI\FrontEnd\` puts parameters with the `GameModes` group in `gameModeParametersStack`.

  `GetGameModeInfo(gameModeType)` reads the mode's `GameModeItems` row with `SELECT * FROM GameModeItems where GameModeType = ?`. From game files, 2026-12-20.
- **Config writes.** `SetupParameters:Config_Write` writes a `Game` group setting with `GameConfiguration.SetValue`. See [front-end.md](front-end.md#game-setup). From game files, 2026-11-29.

## Method

1. Make a test copy of the core mod. In its `.modinfo`, add a `<FrontEndActions>` block with an `UpdateDatabase` action that loads a config XML, and an `UpdateText` action for its names.
2. In the config XML, add a game parameter with `GroupId="GameOptions"`, `Domain="bool"`, `ConfigurationGroup="Game"`, and a `ConfigurationId` of its own. Add one row for each ruleset, as the Barbarian Clans mode does.
3. Restart the game. Open **Single Player**, then **Create Game**, then **Advanced Setup**. Check that the parameter shows. Check `Database.log` and `Modding.log` for errors.
4. Replace the parameter with a game mode: `GroupId="GameModes"`, `NameArrayConfigurationId="GAMEMODES_ENABLED_NAMES"`, and a `GameModeItems` row. Reuse the Barbarian Clans mode's `Portrait`, `Background`, and `Icon`. Restart, and check that the mode shows in the game modes section.
5. Turn the option on, and start the game. In `InGame` on turn 1, run `print(GameConfiguration.GetValue("<ConfigurationId>"))` through a script under `packages/core/bridge/scripts/` that calls `TunerClient.run`.
6. Save the game, exit to the main menu, and load the save. Print the value again.
7. Start a second game with the option left at its default, and print the value in `InGame`.
8. Delete the test copy and the script.

## Results

None yet.

Date checked: the game files on 2026-11-29 and 2026-12-20.
