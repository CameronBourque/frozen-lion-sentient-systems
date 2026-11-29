# Front-end calls

Status: open. Setting up, starting, and auto-starting a game from the `MainMenu` state are confirmed in a running game on Windows. Accepting the two terms screens is read from the game files and not tested.

The calls that set up and start a game from the main menu, how a launch skips the loading screen's button, and how the two terms screens are accepted. The Lua states that the front end lists are in [state-list.md](state-list.md).

## Questions

1. Does the copyright screen's Lua state answer the tuner, and under which name? It wasn't up on the boot of 2026-11-29, so the state list didn't show it.
2. Does the 2K legal screen accept with `FiraxisLive.My2KLegalResponse` from the tuner, as [terms screens](#terms-screens) describes?

## What we know now

### Game setup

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

  A tiny map size also sets the player count to 4, through `MapSize_ValueChanged` in `GameSetupLogic.lua`. Confirmed, 2026-11-29.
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

### Auto-start

- **The flag.** `OnLoadGameViewStateDone` in `<game>\Base\Assets\UI\FrontEnd\LoadScreen.lua` calls `OnActivateButtonClicked()` when `Automation.IsAutoStartEnabled()` is true. That function does what the player's click does.

  No other Lua file in `<game>\Base\Assets\UI\` reads the flag. From game files, 2026-11-29.
- **Setting it.** `Automation.SetAutoStartEnabled(true)` in the `MainMenu` state before `Network.HostGame` starts the game with no click. The game reached turn 1 and answered in `InGame` 29 s after the host. Confirmed, one load, 2026-11-29.
- **It stays on.** After that load, `Automation.IsAutoStartEnabled()` still returned true in `InGame`. `Automation.SetAutoStartEnabled(false)` there turned it off. Confirmed, 2026-11-29.
- **Player loads.** With the flag off, a save that the player loaded from the main menu waited at its button. Confirmed, one load, 2026-11-29.

### Terms screens

- **Copyright screen.** `<game>\Base\Assets\UI\FrontEnd\IntroScreen.lua` shows before the main menu. After a 5 s delay, it accepts by itself when the `Interface` user option `CopyrightAccept` equals `UI.GetAppVersion()`. Otherwise it waits for **Accept**.

  `AcceptEULA()` hides the button, calls `Events.UserAcceptsEULA()`, and saves the version with `Options.SetUserOption("Interface", "CopyrightAccept", version)` and `Options.SaveOptions()`. From game files, 2026-11-29.
- **2K legal screen.** `ShowLegalDialog(dialogData)` in `<game>\Base\Assets\UI\FiraxisLive\My2K.lua` opens it in the `My2K` state. It has no cancel.

  Its agree button calls `FiraxisLive.My2KLegalResponse(agreeList)` with `AgreeCount` and each document's `ID` from `dialogData.documents`, then `OnReturn()`.

  `OnReturn()` is a global. It closes the screen and returns the dialog data, so the tuner can read the IDs from it. From game files, 2026-11-29.

## Method

1. Start the game, and wait at the main menu. Write a Lua file, and run it in a state with a script under `packages/core/bridge/scripts/` that calls `TunerClient.run`. Delete the script after the check.
2. To check setup, run the [Play Now](#game-setup) calls in `MainMenu` with raw values written after `SetToDefaults()`, and print the values after each call. Then add `Network.HostGame`, click the button, and print the values in `InGame`.
3. To check auto-start, run the same calls with `Automation.SetAutoStartEnabled(true)` before `Network.HostGame`. Don't click. List the states until `InGame` answers, then print `Automation.IsAutoStartEnabled()`.
4. Turn the flag off in `InGame`. Quit to the main menu, load a save, and check that the button waits.
5. To check the terms screens, wait for a boot that shows one. List the states, and run the accept calls from [terms screens](#terms-screens) in the screen's state.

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

The second host, with auto-start on, gave the same values.

Date checked: running game on Windows on 2026-11-29, and the game files on 2026-11-29.
