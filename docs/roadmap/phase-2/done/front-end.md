# Phase 2: front-end steps

The finished steps of [phase 2](../README.md) that set up, start, and follow a game from the main menu. The step table's `#` column sets their order.

## Front-end probe

Pull request: feat(core): report the exit to the main menu.

The probe found that the `MainMenu` state can set up and host a game with the Play Now calls, and that a value written before the setup refresh holds into the game.

`Automation.SetAutoStartEnabled(true)` before the host skips the loading screen's button. A mod's front-end UI context doesn't load, so the core mod follows the front end from in game.

The core mod now prints the exit line on an exit to the main menu. The bridge starts a new log file there, drops its state list, and cancels agent turns. The core mod also turns off auto-start after each load.

On 2026-11-29, four games hosted from `MainMenu` started on a tiny Pangaea map with map seed 12345 and game seed 67890. The three hosted with auto-start on reached turn 1 with no click. With the core mod's call in place, the flag read false in the game.

A save loaded by the player afterward waited at its button, and a print on the exit reached the bridge before the front end loaded.

- The setup calls, the setting IDs, auto-start, the terms screens, and the front-end Lua result are in [findings/lua/front-end.md](../../../findings/lua/front-end.md).
- The exit line and the auto-start call are in [design/core/mod/lines.md](../../../design/core/mod/lines.md#exit-line).
- What the bridge does on the exit line is in [design/core/bridge.md](../../../design/core/bridge.md), [logs.md](../../../design/core/logs.md), and [agents/game-load.md](../../../design/agents/game-load.md).
- The open questions on the terms screens move to the [preset launcher](../preset-launcher.md).
