# Front-end calls

Status: open. Setting up, starting, and auto-starting a game from the `MainMenu` state are confirmed in a running game on Windows. So are a mod's front-end UI context that doesn't load, and accepting the copyright screen from the tuner.

Accepting the 2K legal screen is read from the game files and not tested.

The calls that set up and start a game from the main menu, how a launch skips the loading screen's button, how the two terms screens are accepted, and what a mod can run in the front end. The Lua states that the front end lists are in [state-list.md](state-list.md).

## Questions

1. Does the 2K legal screen accept with `FiraxisLive.My2KLegalResponse` from the tuner, as [terms screens](#terms-screens) describes?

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

  The exception is `CITY_STATE_COUNT`. `MapSize_ValueChanged` in `GameSetupLogic.lua` sets the map size's player count, such as 4 for tiny, and its default city-state count. A count written again after the refresh stays. Confirmed, 2026-11-29 and 2026-11-30.
- **Player difficulty.** Each player's `HANDICAP_TYPE_ID` stays at Prince when `GAME_HANDICAP` changes. `PlayerConfigurations[id]:SetHandicapTypeID` after the refresh sets it. Confirmed in `MainMenu`, 2026-11-30.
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

### Auto-start

- **The flag.** `OnLoadGameViewStateDone` in `<game>\Base\Assets\UI\FrontEnd\LoadScreen.lua` calls `OnActivateButtonClicked()` when `Automation.IsAutoStartEnabled()` is true. That function does what the player's click does.

  No other Lua file in `<game>\Base\Assets\UI\` reads the flag. From game files, 2026-11-29.
- **Setting it.** `Automation.SetAutoStartEnabled(true)` in the `MainMenu` state before `Network.HostGame` starts the game with no click. The game reached turn 1 and answered in `InGame` 29 s after the host. Confirmed, one load, 2026-11-29.
- **It stays on.** After that load, `Automation.IsAutoStartEnabled()` still returned true in `InGame`. `Automation.SetAutoStartEnabled(false)` there turned it off. Confirmed, 2026-11-29.
- **Turned off in the load.** With the call in the core mod's `Events.LoadScreenClose` handler, a game hosted with auto-start on skipped its button, and the flag read false in `InGame` with no call from the tuner. Confirmed, one load, 2026-11-29.
- **Player loads.** With the flag off, a save that the player loaded from the main menu waited at its button. Confirmed, one load, 2026-11-29.

### Terms screens

- **Copyright screen.** `<game>\Base\Assets\UI\FrontEnd\IntroScreen.lua` shows before the main menu. After a 5 s delay, it accepts by itself when the `Interface` user option `CopyrightAccept` equals `UI.GetAppVersion()`. Otherwise it waits for **Accept**.

  `AcceptEULA()` hides the button, calls `Events.UserAcceptsEULA()`, and saves the version with `Options.SetUserOption("Interface", "CopyrightAccept", version)` and `Options.SaveOptions()`. From game files, 2026-11-29.

  The saved version is the `CopyrightAccept` line in `UserOptions.txt`, in the folder of `AppOptions.txt`. With the line removed, the next boot shows the screen. Confirmed, 2026-11-30.
- **The copyright screen's state.** While the screen is up, the tuner lists 3 states: `Main State`, `DebugHotloadCache`, and `IntroScreen`. `ContextPtr:GetID()` in `IntroScreen` returns `Intro`, the `LuaContext` ID in `StartupScreen.xml`, so the state's name and its ID differ. Confirmed, 2026-11-30.
- **Accepting it from the tuner.** `AcceptEULA()` in `IntroScreen` accepted the screen, and saved the version to `UserOptions.txt`. The main menu's 32 states replaced `IntroScreen` 1.3 s later. Confirmed, one boot, 2026-11-30.
- **2K legal screen.** `ShowLegalDialog(dialogData)` in `<game>\Base\Assets\UI\FiraxisLive\My2K.lua` opens it in the `My2K` state. It has no cancel.

  Its agree button calls `FiraxisLive.My2KLegalResponse(agreeList)` with `AgreeCount` and each document's `ID` from `dialogData.documents`, then `OnReturn()`.

  `OnReturn()` is a global. It closes the screen and returns the dialog data, so the tuner can read the IDs from it.

  The data is local to `My2K.lua`, so the tuner calls `OnReturn()` before the accept, and `ShowLegalDialog(data)` to show the screen again when the accept fails. From game files, 2026-11-29.

### Mod Lua in the front end

- **A front-end UI context doesn't load.** An `AddUserInterfaces` action with `<Context>FrontEnd</Context>` in a mod's `<FrontEndActions>` made no Lua state, and its script printed nothing to `Lua.log`. The mod was on, and `Modding.log` had no line for the action. Confirmed, one boot, 2026-11-29.
- **No front-end hook loads extra files.** In `<game>\Base\Assets\UI\`, the files that call `include("Name_", true)` to load the files that match a prefix are all in-game screens. None is in `FrontEnd\`. From game files, 2026-11-29.
- **Front-end actions in other mods.** The game's own `.modinfo` files use `UpdateDatabase`, `UpdateText`, `UpdateIcons`, `UpdateArt`, `UpdateColors`, `AddMap`, and `ImportFiles` in `<FrontEndActions>`, and import no Lua.

  The mod manager mod in Steam Workshop item 1601259406 changes a front-end screen by importing its own `UI/mods.lua` and `mods.xml` in place of the game's. From game files, 2026-11-29.
- **The exit event.** `OnYes` in `<game>\Base\Assets\UI\Menus\InGameTopOptionsMenu.lua`, `EndGameMenu.lua`, and `ActionPanel.lua` call `Events.ExitToMainMenu()` to exit to the main menu. `ARXManager.lua` listens for it in game. From game files, 2026-11-29.
- **A print on the exit gets through.** A print from an `Events.ExitToMainMenu` handler in the core mod's UI state reached the tuner client 0.27 s before the first front-end output. The socket stayed open. Confirmed, one exit from the pause menu, 2026-11-29.
- **The tuner reaches the front end.** The bridge can run Lua in `MainMenu` and list the states, as [game setup](#game-setup) and [state-list.md](state-list.md#state-list-over-a-session) describe. Confirmed, 2026-11-29.

## Method

1. Start the game, and wait at the main menu. Write a Lua file, and run it in a state with a script under `packages/core/bridge/scripts/` that calls `TunerClient.run`. Delete the script after the check.
2. To check setup, run the [Play Now](#game-setup) calls in `MainMenu` with raw values written after `SetToDefaults()`, and print the values after each call. Then add `Network.HostGame`, click the button, and print the values in `InGame`.
3. To check auto-start, run the same calls with `Automation.SetAutoStartEnabled(true)` before `Network.HostGame`. Don't click. List the states until `InGame` answers, then print `Automation.IsAutoStartEnabled()`.
4. Turn the flag off in `InGame`. Quit to the main menu, load a save, and check that the button waits.
5. To check the terms screens, close the game and remove the `CopyrightAccept` line from `UserOptions.txt`, so the next boot shows the copyright screen. The 2K legal screen shows only when 2K sends new documents. List the states, and run the accept calls from [terms screens](#terms-screens) in the screen's state.
6. To check a mod's front-end Lua, add an `AddUserInterfaces` action with `<Context>FrontEnd</Context>` to `<FrontEndActions>` in a test copy of the core mod's `.modinfo`, with a script that prints a line. Restart the game. Check the state list, `Lua.log`, and `Modding.log`.
7. To check the exit, start a game, and listen to the tuner's output with a script that logs each line with its time. Exit to the main menu from the pause menu. Check that the core mod's `GAME_EXIT` line comes before the front-end output.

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

Date checked: running game on Windows on 2026-11-29 and 2026-11-30, and the game files on 2026-11-29.
