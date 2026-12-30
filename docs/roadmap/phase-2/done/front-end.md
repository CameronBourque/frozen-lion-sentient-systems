# Phase 2: front-end steps

The finished steps of [phase 2](../README.md) that set up, start, and follow a game from the main menu. The step table's `#` column sets their order.

## Front-end probe

Pull request: feat(core): report the exit to the main menu.

The probe found that the `MainMenu` state can set up and host a game with the Play Now calls, and that a value written before the setup refresh holds into the game.

`Automation.SetAutoStartEnabled(true)` before the host skips the loading screen's button. A mod's front-end UI context doesn't load, so the core mod follows the front end from in game.

The core mod now prints the exit line on an exit to the main menu. The bridge starts a new log file there, drops its state list, and cancels agent turns. The core mod also turns off auto-start after each load.

On 2026-11-29, four games hosted from `MainMenu` started on a tiny Pangaea map with map seed 12345 and game seed 67890. The three hosted with auto-start on reached turn 1 with no click. With the core mod's call in place, the flag read false in the game.

A save loaded by the player afterward waited at its button, and a print on the exit reached the bridge before the front end loaded.

- The setup calls, the setting IDs, auto-start, the terms screens, and the front-end Lua result are in [findings/lua/front-end/](../../../findings/lua/front-end/README.md).
- The exit line and the auto-start call are in [design/core/mod/lines/load-and-end.md](../../../design/core/mod/lines/load-and-end.md#exit-line).
- What the bridge does on the exit line is in [design/core/bridge/connect-and-load.md](../../../design/core/bridge/connect-and-load.md), [logs.md](../../../design/core/bridge/logs.md), and [agents/game-load.md](../../../design/agents/game-load.md).
- The open questions on the terms screens moved to the preset launcher.

## Preset launcher

Pull request: feat(core): add the preset launcher.

`npm run preset -- <name>` starts a test preset from the main menu with no click. It accepts the copyright screen and the 2K legal screen, sets up the game with the Play Now calls, reads each value back.

Then it hosts with auto-start on, and waits for `GAME_READY`.

The setup writes the city-state count again after the refresh, which resets it, and gives each player the preset's difficulty.

On 2026-11-30, two runs of the smoke test preset started on turn 1 in about 30 s each, with the same terrain and the same starting positions. Player 0 was human, and every value matched the preset.

- The preset files and the launcher are in [design/testing.md](../../../design/testing.md#presets).
- The terms screens, the setup values, the player difficulty, and autosaves are in [findings/lua/front-end/](../../../findings/lua/front-end/README.md). The question on the 2K legal screen stays open there.
- Which player is human after a host, and the all-computer test, are in [findings/lua/slots.md](../../../findings/lua/slots.md). Which slots agents play is in [design/agents/slot-type/game-modes.md](../../../design/agents/slot-type/game-modes.md#decisions).
