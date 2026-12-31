# Log cleanup

Delete the log files of play that no save or win kept, each time a new game starts, so they don't pile up in the `logs` folder. Part of [phase 4](README.md).

Civ VI replaces its own `Lua.log` at each startup, and this follows it: a log that you want after a crash is there until you start the next new game. There is no waiting period and no setting.

## Tasks

1. **New game.** Add `new` or `saved` to the `LOAD_READY` line, from `GameConfiguration.IsSavedGame()`, and read it in the bridge's `load_ready` event. A line with neither, from an older core mod, never starts a cleanup.

   An empty `before` in a `checkpoint` record can't tell the two apart, because a save from before the checkpoint IDs gives one too.

   Commit: `feat(core): tell a new game from a loaded one`.
2. **Files to delete.** Add a function that reads every log file in the folder and names the files to delete, with tests. Share the parser and the checkpoint chains with the [evaluator](../../design/evaluation/branch.md#path), so both agree on what was saved.

   A file's own IDs are the `id` fields of its `checkpoint` records. An ID is used when any file has it in a `before` list, since a save or a win puts it there.

   Commit: `feat(core): find the logs of unsaved play`.

   - Delete a file with IDs of its own when none of them is used. The IDs in its `before` lists don't count, because a file that starts with a load names the loaded save there. Look for the use in every file, because a restart of the bridge can put a turn in one file and its save in the next.
   - Delete a file with no checkpoint ID and no sign of play, such as the main menu's. A finished turn, an agent action, a model call, or a metrics file is a sign of play.
   - Keep a file that is the only one to show that a kept file's ID is used. After a save with the bridge off, only the next connect's record names that save, and the next cleanup would delete the saved turns without it.
   - Keep a file with a used ID of its own, even with no finished turn or with unsaved turns after the save. The [branch](../../design/evaluation/branch.md#path) of a later save can go back through it.
   - Keep a file with signs of play and no checkpoint ID, because nothing says whether the play was saved.
   - Keep a file with no `info` record. At a `logLevel` of `warn` or `error`, a saved game's file has no `checkpoint` or `turn_ended` record either.
   - Keep a file that can't be read.
   - Test a file that ends with the next game's first `checkpoint` record. A new game can [autosave before `LOAD_READY`](../../findings/lua/new-or-loaded.md#what-we-know-now), so the main menu's file or the last game's file gets that record.
3. **Cleanup.** On a `LOAD_READY` of a new game, open the new log file, then delete each file that task 2 names, with its `.metrics.jsonl` and `.replay.json` files. Commit: `feat(core): delete the logs of unsaved play when a new game starts`.

   - Never delete the open file, or a report that `npm run evaluate` wrote.
   - Log one record with the number of files deleted. A file that can't be deleted logs a warning, and the game goes on.
   - Do nothing on a loaded save, an exit to the main menu, or a connect. A bridge that starts in the middle of a new game would otherwise delete the log of that game's first turns.

## Done when

- You start a game, end a turn with no save or autosave, and quit. Its log is there at the main menu and after you load another save. It is gone, with its metrics file, once you start a new game.
- The logs of a game with an autosave, of a won game, and from before the checkpoint IDs are still there.
- **Restart** in the pause menu counts as a new game, and a save loaded in the lobby of a hosted game doesn't.

## Record

- [design/core/bridge/logs.md](../../design/core/bridge/logs.md): what the cleanup deletes and keeps, when it runs, and why it has no waiting period. It deletes the log of a game that was saved only with the bridge off, when the bridge never connects to that game again.
- [design/core/mod/lines/load-and-end.md](../../design/core/mod/lines/load-and-end.md#load-signal): `new` or `saved` on the load signal.
- [design/evaluation/branch.md](../../design/evaluation/branch.md#end): unsaved play can be evaluated only until the next new game, unless its file also holds a save or a win.
