# Game setup

Status: confirmed. Setting up and starting a game from the `MainMenu` state are confirmed in a running game on Windows.

The calls that set up and host a game from the main menu with no setup screen, and the settings a preset writes. See the [front-end findings](README.md).

## Questions

None open.

## What we know now

- **Play Now.** `OnStateTransition` in `<game>\Base\Assets\UI\FrontEnd\MainMenu.lua` sets up and hosts a game with no setup screen. It calls these functions in this order:

  ```lua
  GameConfiguration.SetToDefaults()
  GameConfiguration.SetValue("RULESET", nil)
  BuildHeadlessGameSetup()
  RebuildPlayerParameters(true)
  GameSetup_RefreshParameters()
  ReleasePlayerParameters()
  HideGameSetup()
  Network.HostGame(ServerType.SERVER_TYPE_NONE)
  ```

  `RULESET` is cleared so that the refresh picks the ruleset. From game files, confirmed in a running game, 2026-11-29.
- **The `MainMenu` state.** `MainMenu.lua` includes `PlayerSetupLogic`, which includes `GameSetupLogic`. The functions above are globals in the `MainMenu` state, and the tuner can call them there. Confirmed, 2026-11-29.
- **Start Game.** `OnStartButton` in `AdvancedSetup.lua` shows the city-state and leader-pool warnings, then calls `HostGame()`. That function calls `Network.HostGame(ServerType.SERVER_TYPE_NONE)` too.

  `AdvancedSetup` has no Lua state of its own. From game files, 2026-11-29.
- **Config writes.** `SetupParameters:Config_Write` in `<game>\Base\Assets\UI\Scripts\SetupParameters.lua` writes each setting with `GameConfiguration.SetValue`, `MapConfiguration.SetValue`, or `PlayerConfigurations[id]:SetValue`, by its `ConfigurationGroup`. From game files, 2026-11-29.
- **Values written before the refresh.** A raw value written after `SetToDefaults()` and before `BuildHeadlessGameSetup()` stays through the refresh, and the game starts with it.

  The exception is `CITY_STATE_COUNT`. `MapSize_ValueChanged` in `GameSetupLogic.lua` sets the map size's player count, such as 4 for tiny, and its default city-state count. A count written again after the refresh stays. Confirmed, 2026-11-29 and 2026-11-30.
- **Player difficulty.** Each player's `HANDICAP_TYPE_ID` stays at Prince when `GAME_HANDICAP` changes. `PlayerConfigurations[id]:SetHandicapTypeID` after the refresh sets it. Confirmed in `MainMenu`, 2026-11-30.
- **Difficulty in a hosted game.** `GameDifficulty` in `SetupParameters.xml` has `SupportsInternetMultiplayer="0"`, so an internet game doesn't offer it. `PlayerDifficulty` has no such limit. `StagingRoom.lua` makes a dropdown of it for each player. From game files, 2026-12-28.

  What it changes is in [player-difficulty.md](player-difficulty.md).
- **Default player count in a network game.** `MapSize_ValueChanged` in `GameSetupLogic.lua` limits the map size's default player count to 8 in a network game. The defaults are 10 for large and 12 for huge. From game files, 2026-12-28.

  `GameConfiguration.SetParticipatingPlayerCount(12)` right after it goes past the limit. A private hosted game on a huge map started with 12 major civs. Confirmed, 2026-12-28.
- **Slots after a new player count.** A lower count sets the `SS_COMPUTER` slots past it to `SS_CLOSED`, and clears the values that a mod wrote to them. A higher count opens them as `SS_COMPUTER`. Confirmed, 2026-12-28.

  An `SS_TAKEN` slot past the count stays in the game, with its values. Set to `SS_COMPUTER` before `MapSize_ValueChanged`, it closed too. Set after it, the lower count left 4 players in place of 2. Confirmed, 2026-12-28.
- **A setting for one screen only.** `GetRelevantParameters(o, parameter)` in `GameSetupLogic.lua` drops a `Parameters` row that doesn't support the game mode. A row that supports none was missing, with no value, from single-player, internet, and hotseat setups in `MainMenu`.

  A context that replaced the function in its own state got the row, with its control and its default value. Confirmed, 2026-12-28.
- **Fewer choices for a setting.** When a context defines `GameParameters_FilterValues(o, parameter, values)`, the setup calls it for each setting. `o:Default_Parameter_FilterValues` is the game's own filter.

  When it left out the picked value and the default, the setup picked the first value left. A dropdown with one choice is gray. Confirmed, 2026-12-28.
- **Drawn settings.** `GameSetup_RefreshParameters()` with no `BuildHeadlessGameSetup()` before it draws a control for each setting. The context needs the stacks and the instances of `HostGame.xml`, with the same names.

  It calls the globals `GameParameters_UI_CreateParameter(o, parameter)`, `MapSize_ValueChanged(parameter)`, and `UI_PostRefreshParameters()`, so a context can replace them in its own state. A setting with no control still keeps its value. Confirmed, 2026-12-28.
- **Locked dropdowns before the host.** `CheckExternalEnabled` in `PlayerSetupLogic.lua` turns off the leader and difficulty dropdowns of every other player in a multiplayer game, unless `Network.IsGameHost()` is true. A screen can [replace the rule](setup-leaders.md#what-we-know-now). From game files, 2026-12-28.
- **Slots before the host.** After the setup, every slot reads `SS_COMPUTER`, and `Network.GetLocalPlayerID()` returns -1. Confirmed, 2026-11-30.
- **Online speed.** `GAMESPEED_ONLINE` has `SupportsSinglePlayer="0"` in `SetupParameters.xml`, so the setup screen doesn't offer it in a single-player game. A raw value written before the refresh stays. Confirmed, 2026-11-30.
- **Autosaves.** The options screen in `<game>\Base\Assets\UI\Options.lua` sets the turns between autosaves with the `Gameplay` user option `AutoSaveFrequency`, and how many it keeps with `AutoSaveKeepCount`, where 999999 keeps all. They aren't setup parameters.

  `Options.SaveOptions()` from `MainMenu` wrote both to `UserOptions.txt`. Confirmed, 2026-11-30.
- **Leaders.** `Player_WriteParameterValues` in `PlayerSetupLogic.lua` sets a leader with `SetLeaderName`, `SetLeaderTypeName`, and `SetLeaderRandomPoolID`, in that order. `GetPlayerParameters(id)` returns the parameters that make those calls. From game files, 2026-11-29.
- **Save loads.** With the `Debug` app option `PlayNowSave` set, Play Now calls `Network.LeaveGame()` and `Network.LoadGame(save, ServerType.SERVER_TYPE_NONE)` in place of the setup. From game files, 2026-11-29.

The settings in `<game>\Base\Assets\Configuration\Data\SetupParameters.xml` that a preset needs:

| Setting | Group | Config ID | Value |
| --- | --- | --- | --- |
| Map | Map | `MAP_SCRIPT` | A script name, such as `Pangaea.lua` |
| Map size | Map | `MAP_SIZE` | `DB.MakeHash("MAPSIZE_TINY")` |
| Map seed | Map | `RANDOM_SEED` | An integer |
| Game seed | Game | `GAME_SYNC_RANDOM_SEED` | An integer |
| Ruleset | Game | `RULESET` | A ruleset type, such as `RULESET_EXPANSION_2` |
| Difficulty | Game | `GAME_HANDICAP` | A hash of a difficulty type |
| Game speed | Game | `GAME_SPEED_TYPE` | A hash of a game speed type |
| City-state count | Game | `CITY_STATE_COUNT` | An integer |
| Player difficulty | Player | `HANDICAP_TYPE_ID` | A hash of a difficulty type |
| Leader | Player | `LEADER_TYPE_ID` | Set through `GetPlayerParameters(id)` |

## Method

1. Start the game, and wait at the main menu. Write a Lua file, and run it in a state with a script under `packages/core/bridge/scripts/` that calls `TunerClient.run`. Delete the script after the check.
2. Run the [Play Now](#what-we-know-now) calls in `MainMenu` with raw values written after `SetToDefaults()`, and print the values after each call. Then add `Network.HostGame`, click the button, and print the values in `InGame`.

## Results

Hosted from `MainMenu` on 2026-11-29, with `RULESET` cleared and the four values written before the refresh:

| Value | Written | After the refresh | In `InGame` on turn 1 |
| --- | --- | --- | --- |
| `MAP_SCRIPT` | `Pangaea.lua` | `Pangaea.lua` | `Pangaea.lua` |
| `MAP_SIZE` | `-601637951`, the tiny hash | `-601637951` | `-601637951` |
| `RANDOM_SEED` | `12345` | `12345` | `12345` |
| `GAME_SYNC_RANDOM_SEED` | `67890` | `67890` | `67890` |
| `RULESET` | Cleared | `RULESET_EXPANSION_2` | `RULESET_EXPANSION_2` |
| Players | Not written | 4 | 4 major civs alive |

A second host, with [auto-start](auto-start.md) on, gave the same values.

Date checked: running game on Windows on 2026-11-29 and 2026-11-30, and the game files on 2026-11-29 and 2026-12-28.
