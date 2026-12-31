# Log cleanup

Delete the log files of play that no save or win kept, each time a new game starts, so they don't pile up in the `logs` folder. Part of [phase 4](README.md).

Civ VI replaces its own `Lua.log` at each startup, and this follows it: a log that you want after a crash is there until you start the next new game. There is no waiting period and no setting.

## Tasks

1. **New game.** Add `new` or `saved` to the `LOAD_READY` line, from `GameConfiguration.IsSavedGame()`, and read it in the bridge's `load_ready` event. A line with neither, from an older core mod, never starts a cleanup.

   An empty `before` in a `checkpoint` record can't tell the two apart, because a save from before the checkpoint IDs gives one too.

   Commit: `feat(core): tell a new game from a loaded one`.
2. **Files to delete.** Add a function that reads every log file in the folder and names the files to delete, by the rules in [log-cleanup.md](../../design/core/bridge/log-cleanup.md), with tests. Commit: `feat(core): find the logs of unsaved play`.
3. **Cleanup.** On a `LOAD_READY` of a new game, open the new log file, then delete each file that task 2 names, with its `.metrics.jsonl` and `.replay.json` files. Commit: `feat(core): delete the logs of unsaved play when a new game starts`.

   - Never delete the open file, or a report that `npm run evaluate` wrote.
   - Remove `findUnsavedLogs` from the allowed exports in `scripts/test-only-exports/src/index.mjs`.
   - Log one record with the number of files deleted. When task 2's function returns a reason instead of files, log it as a warning. A file that can't be deleted logs a warning, and the game goes on.
   - Do nothing on a loaded save, an exit to the main menu, or a connect. A bridge that starts in the middle of a new game would otherwise delete the log of that game's first turns.

## Done when

- You start a game, end a turn with no save or autosave, and quit. Its log is there at the main menu and after you load another save. It is gone, with its metrics file, once you start a new game.
- The logs of a game with an autosave, of a won game, and from before the checkpoint IDs are still there.
- **Restart** in the pause menu counts as a new game, and a save loaded in the lobby of a hosted game doesn't.

## Record

- [design/core/bridge/log-cleanup.md](../../design/core/bridge/log-cleanup.md): when the cleanup runs, what it deletes beside each log, and why it has no waiting period.
- [design/core/mod/lines/load-and-end.md](../../design/core/mod/lines/load-and-end.md#load-signal): `new` or `saved` on the load signal.
- [design/evaluation/branch.md](../../design/evaluation/branch.md#end): unsaved play can be evaluated only until the next new game, unless its file also holds a save or a win.
