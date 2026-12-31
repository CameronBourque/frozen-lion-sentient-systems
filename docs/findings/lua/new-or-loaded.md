# New game or loaded save

Status: confirmed. In a running game on Windows, `GameConfiguration.IsSavedGame()` told a new game from a loaded save at the loading screen, after a restart too.

Whether the core mod can tell a new game from a loaded save as the loading screen shows its button, and what the game saves before that. See the [Lua findings](README.md).

## Questions

None open.

## What we know now

Confirmed on Windows, 2026-12-31:

- **It is false in a new game and true in a loaded save** at `Events.LoadGameViewStateDone`, in single player and in a hosted game.
- **A restart is a new game.** After `Network.RestartGame()`, which **Restart** in the pause menu calls, it was false. It was false even when the game before the restart was a loaded save, where it had been true.
- **A new game's first autosave can come before the loading screen's button.** With an autosave each turn, `GAME_SAVED` came 1.2 to 1.8 s before `LOAD_READY` in each new game and restart. The bridge's `checkpoint` record of that save is then in the log file before the game's own.

## Method

1. Connect a script under `packages/core/bridge/scripts/` that prints the core mod's lines and runs Lua in a state with `TunerClient.run`. Delete it after the check.
2. Host a single-player game from `MainMenu`, as [game-setup.md](front-end/game-setup.md#what-we-know-now) says. Read the `LOAD_READY` line. Save the game.
3. In `InGame`, call `Network.RestartGame()`. Load the save, and call it again.
4. Host an online game from `MainMenu` with two agent seats, as [own-lobby.md](front-end/own-lobby.md#method) says. Save it, exit to the main menu, and load the save with `SERVER_TYPE_STEAM` and a launch handler.
5. Delete the saves.

## Results

| Game | `LOAD_READY` |
| --- | --- |
| New single-player game | `new` |
| Restart of that game | `new` |
| Loaded save | `saved` |
| Restart of the loaded save | `new` |
| New hosted game | `new` |
| Save loaded as a hosted game | `saved` |

The calls ran from the tuner, not from the lobby's own buttons.

Date checked: running game on Windows, 2026-12-31.
