# Log cleanup

How the bridge deletes the log files that hold only unsaved play each time a new game starts, and which files always stay. Part of the [bridge](README.md).

`src/log-cleanup.ts` deletes the files, and `src/unsaved-logs.ts` reads every [log file](logs.md) in the folder and names them.

## When it runs

A [`LOAD_READY new` line](../mod/lines/load-and-end.md#load-signal) makes a cleanup due, and it runs on the next connect. The load [resets the connection](../../../findings/lua/state-list.md#state-list-over-a-session), so that connect comes right after it. **Restart** in the pause menu starts a new game too.

It doesn't run on a loaded save, an exit to the main menu, or a connect with no new game before it. A line from an older core mod, which doesn't say whether the game is new, starts none either.

For each log it deletes the metrics and replay files beside it first, and the log last. A report that `npm run evaluate` wrote stays, and so does the open log.

The bridge logs one `logs_deleted` record with the number of logs, or none when there was nothing to delete. A file that can't be deleted gets a `log_cleanup_failed` warning, and the next new game tries again.

## Unsaved logs

The bridge reads the logs with the evaluator's parser, and takes the [checkpoint IDs](../../memory.md#checkpoint-ids) that a save or a win used from `src/evaluation/branch.ts`. The cleanup and the [reports](../../evaluation/branch.md) then agree on what was saved.

A log's own IDs are the `id` fields of its `checkpoint` records. An ID is used when any log in the folder has it in a `before` list.

- **A log with IDs of its own** is unsaved when none of them is used. The save can be in another file, because a restart of the bridge starts a new one.
- **A log with no ID** is unsaved when it has no sign of play, as the main menu's has none. A metrics file beside it is a sign of play. So is any record that the [evaluator](logs.md) reads, except `metrics_failed`, which the bridge can log with no game.

The IDs in a log's own `before` lists don't make it saved. A log that starts with a load names the loaded save there, and the play after the load can still be unsaved.

## Logs that stay

- **A log with a used ID,** with all of its turns. It can hold unsaved turns after the save, and the path of a later save can go back through it.
- **A log with play and no ID,** as from before the IDs. Nothing says whether its play was saved.
- **A log that is the last proof of a save.** After a save with the bridge off, only the next connect names the save, in a log that can itself be unsaved. Without that log, the next cleanup would take the saved play for unsaved. When several logs prove the same save, the oldest stays.
- **A log with no `info` record.** At a [level](logs.md) of `warn` or `error`, the bridge logs no `checkpoint` record, so a saved game's log shows no save.
- **A log with a line that can't be read,** because that line may name a save.

When a file can't be read at all, the bridge deletes nothing and warns with the reason.

## Limits

- **A save that no log names.** When the bridge is off for a save and never connects to that game again, the log of the play before it counts as unsaved.
- **The next game's first record.** A game can [autosave before `LOAD_READY`](../../../findings/lua/new-or-loaded.md#what-we-know-now), so its first `checkpoint` record can be in the log before its own. If a save uses that ID later, the earlier log stays too.

## Decisions

| Decision | Reason |
| --- | --- |
| The cleanup runs when a new game starts, with no waiting period and no setting | It follows Civ VI, which replaces its own `Lua.log` at each startup. A log that you want after a crash is there until you start the next new game |
| It waits for the connect after the load | Reading the logs keeps the bridge busy, for 0.1 to 0.2 s in two live runs. `GAME_READY` and the reset come within that time, and the reset drops a line that the bridge hasn't read. Both runs lost `GAME_READY` when the cleanup ran on `LOAD_READY` |
| It doesn't run when the bridge first connects | A bridge that starts in the middle of a new game would delete the log of that game's first turns |
| The log is deleted after the files beside it | When one of them can't be deleted, the log is still there, so the next cleanup finds them all again |
| A log is deleted only when the logs show that its play is unsaved | A log can't be brought back, and one that stays by mistake costs a few KB |
| One file that can't be read stops the whole cleanup | It may hold the only record of a save in another log. A sync tool can lock a file for a moment, and the next new game tries again |
| A line that can't be read keeps only its own log | A crash can cut a log's last line for good, so stopping for it would end every later cleanup |
| The files are read each time, with no index of saves | The logs already hold every ID. An index would be a second record that could disagree with them |
