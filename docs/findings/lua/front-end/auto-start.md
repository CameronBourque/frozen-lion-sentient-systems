# Auto-start

Status: confirmed. Turning auto-start on in the `MainMenu` state, and off in game, are confirmed in a running game on Windows.

How a launch skips the loading screen's button, and how the flag is turned off again. See the [front-end findings](README.md).

## Questions

None open.

## What we know now

- **The flag.** `OnLoadGameViewStateDone` in `<game>\Base\Assets\UI\FrontEnd\LoadScreen.lua` calls `OnActivateButtonClicked()` when `Automation.IsAutoStartEnabled()` is true. That function does what the player's click does.

  No other Lua file in `<game>\Base\Assets\UI\` reads the flag. From game files, 2026-11-29.
- **Multiplayer skips the button without the flag.** `OnLoadGameViewStateDone` calls `OnActivateButtonClicked()` when `GameConfiguration.IsAnyMultiplayer()` is true, before it reads the flag. A `SERVER_TYPE_STEAM` game with the flag off started with no click. Confirmed, one load, 2026-12-22.
- **Setting it.** `Automation.SetAutoStartEnabled(true)` in the `MainMenu` state before `Network.HostGame` starts the game with no click. The game reached turn 1 and answered in `InGame` 29 s after the host. Confirmed, one load, 2026-11-29.
- **It works for a load.** Set in `MainMenu` before a save was loaded with `SERVER_TYPE_NONE`, it skipped the button. Confirmed, four loads, 2026-12-23.
- **It stays on.** After that load, `Automation.IsAutoStartEnabled()` still returned true in `InGame`. `Automation.SetAutoStartEnabled(false)` there turned it off. Confirmed, 2026-11-29.
- **Turned off in the load.** With the call in the core mod's `Events.LoadScreenClose` handler, a game hosted with auto-start on skipped its button, and the flag read false in `InGame` with no call from the tuner. Confirmed, one load, 2026-11-29.
- **Player loads.** With the flag off, a save that the player loaded from the main menu waited at its button. Confirmed, one load, 2026-11-29.

## Method

1. Start the game, and wait at the main menu. Run Lua in a state through a script under `packages/core/bridge/scripts/` that calls `TunerClient.run`. Delete the script after the check.
2. Run the [game setup](game-setup.md) calls in `MainMenu` with `Automation.SetAutoStartEnabled(true)` before `Network.HostGame`. Don't click. List the states until `InGame` answers, then print `Automation.IsAutoStartEnabled()`.
3. Turn the flag off in `InGame`. Quit to the main menu, load a save, and check that the button waits.

## Results

The game hosted with auto-start on reached turn 1 with no click, and answered in `InGame` 29 s after the host, on 2026-11-29. The flag read true there until a call turned it off. With the call in the core mod's `Events.LoadScreenClose` handler, it read false with no call from the tuner.

Date checked: running game on Windows on 2026-11-29 and 2026-12-23, and the game files on 2026-11-29.
