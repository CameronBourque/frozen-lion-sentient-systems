# Front-end probe

Find how the game's front end sets up and starts a game, and how the bridge can follow it, so the [preset launcher](preset-launcher.md) can be built on known calls. Part of [phase 2](README.md).

The calls that set up and start a game, and what a mod can run in the front end, are in [lua/front-end.md](../../findings/lua/front-end.md).

## Tasks

1. **Front-end calls.** Record the calls that set up and start a game from the `MainMenu` state, auto-start, and the terms screens. Commit: `docs: record the front-end calls that start a game`.
2. **Front-end Lua.** Record that a mod can't add a UI context in the front end, so the bridge follows the front end through the tuner. Commit: `docs: record that a mod can't run Lua in the front end`.
3. **Exit report.** Print the [exit line](../../design/core/mod/lines.md#exit-line) from the core mod on `Events.ExitToMainMenu`. In the bridge, log it as `game_exit`, start a new log file, drop the state list, and cancel any agent turn. Commit: `feat(core): report the exit to the main menu`.
4. **Auto-start off.** In the core mod's `Events.LoadScreenClose` handler, call `Automation.SetAutoStartEnabled(false)`, so a launch doesn't leave [auto-start](../../findings/lua/front-end.md#auto-start) on for the player's next load. Commit: `feat(core): turn off auto-start after each load`.

## Done when

The bridge logs an exit to the main menu and ends the old game's log file there, and the core mod turns off auto-start after each load.

## Record

- The exit line, in [lines.md](../../design/core/mod/lines.md#exit-line), [core/bridge.md](../../design/core/bridge.md), and [logs.md](../../design/core/logs.md).
- The auto-start flag that the core mod clears, in the [load signal](../../design/core/mod/lines.md#load-signal).
