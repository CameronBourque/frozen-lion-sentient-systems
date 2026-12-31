# Log cleanup

Which log files hold only unsaved play, so that the bridge can delete them. Part of the [bridge](README.md).

`findUnsavedLogs` in `src/log-cleanup.ts` reads every [log file](logs.md) in a folder and names the ones to delete. It deletes nothing itself. Nothing calls it yet. [Phase 4](../../../roadmap/phase-4/log-cleanup.md) adds the call when a new game starts.

It reads the logs with the evaluator's parser, and takes the [checkpoint IDs](../../memory.md#checkpoint-ids) that a save or a win used from `src/evaluation/branch.ts`. The cleanup and the [reports](../../evaluation/branch.md) then agree on what was saved.

## Unsaved logs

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

When a file can't be read at all, no log is named, and the call returns the reason.

## Limits

- **A save that no log names.** When the bridge is off for a save and never connects to that game again, the log of the play before it counts as unsaved.
- **The next game's first record.** A game can [autosave before `LOAD_READY`](../../../findings/lua/new-or-loaded.md#what-we-know-now), so its first `checkpoint` record can be in the log before its own. If a save uses that ID later, the earlier log stays too.

## Decisions

| Decision | Reason |
| --- | --- |
| A log is deleted only when the logs show that its play is unsaved | A log can't be brought back, and one that stays by mistake costs a few KB |
| One file that can't be read stops the whole cleanup | It may hold the only record of a save in another log. A sync tool can lock a file for a moment, and the next new game tries again |
| A line that can't be read keeps only its own log | A crash can cut a log's last line for good, so stopping for it would end every later cleanup |
| The files are read each time, with no index of saves | The logs already hold every ID. An index would be a second record that could disagree with them |
