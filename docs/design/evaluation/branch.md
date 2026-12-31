# Branch of a report

How a report covers one branch of a game, up to a win, a save, or the last turn played, and leaves the other branches out. The [metrics line](metrics-line.md) and the log give the IDs it follows.

You can play to turn 20, load turn 10, and play to turn 15. The report then has turns 1 to 10 from the first try and turns 11 to 15 from the second. The first try's turns 11 to 20 stay in the files, and a report of their own can cover them.

## End

A report ends at one checkpoint and goes back from there to the start of the game. `npm run evaluate` takes these options:

- **`--at <ID>`** ends at that checkpoint. It can be a save, a win, or turns that nobody saved. The report gets the ID in its file names, so it doesn't replace the others.

  The logs of turns that nobody saved are there [until the next new game](../core/bridge/log-cleanup.md), unless their file also holds a save or a win.
- **`--at latest`** ends at the last turn played.
- **`--list`** writes no report. It lists the checkpoints that one can end at, each with its last turn, its kind, and the time of its last metrics lines.

With no option, the report ends at the last win: the last metrics lines with an `ending`, in the order of the game's files. It warns when the game was played on after that win. In a game that nobody has won, it ends at the last turn played.

## Path

Each metrics line holds the [checkpoint ID](../memory.md#checkpoint-ids) that the game's next save takes. Each `checkpoint` record in the [log](../core/bridge/logs.md) holds such an ID and the ones before it.

The evaluator starts at the ID that the report ends at, and goes back through those records to the oldest ID it knows. The IDs on the way are the path.

A load gives the game a new ID that follows the loaded save's. What was played between that save and the load has other IDs, so it is off the path.

A win uses up an ID too. What you play after it, with **Just One More Turn** or from an earlier save, is off the win's path. When you win again after playing on, the later win's path goes back over the first win.

`src/evaluation/branch.ts` finds the path and picks the lines and records on it.

## What counts

- **Metrics lines.** A line counts when its ID is on the path. For each turn, the first `start` write and the last `final` write count. A second `start` write comes from a load in the middle of the turn, so the first one is the turn's real start.
- **Log records.** The records hold no ID, so each takes the one of the last `checkpoint` record before it in its file. The turns that ended and the state sizes on the path set the [snapshots](skill-measure/report.md#snapshot-turns).
- **Reliability.** The [reliability numbers](skill-measure/reliability.md#records-and-turns) count every record, on the path or not, because the agent played those turns and they cost tokens.

## Missing IDs

- **When the lines that the report ends at have no ID,** as in a game from before the IDs, every line and record counts. The latest write of each turn and point replaces the earlier ones.
- **When the path stops partway,** the turns before its first turn count in that same way, and the report warns. This happens when a game began before the IDs, or when the bridge was off for a load and a save, so no record joins the two parts.
- **A log record before its file's first `checkpoint` record has no ID,** so it doesn't count from the path's first turn on. A file can start with a load, and the ID of the file before it would then be wrong.
- **When the bridge was off for a win,** no `final` line says who won. The win still used up an ID, so `--list` shows it as a save, and a report ends there only with `--at`.

## Decisions

| Decision | Reason |
| --- | --- |
| You can end a report at any checkpoint | Each save, each win, and the turns after them have an ID, so one rule covers a finished game, an earlier moment, and a game still in progress |
| Without `--at`, a report ends at the last win, when there is one | A load to look at an earlier turn, or a few turns more after the end, would otherwise drop the finished game |
| With no win, it ends at the last metrics line, not at the highest turn | A load can go back, so the game can finish on a lower turn than an undone branch reached |
| The log records take their ID from the `checkpoint` records, not from a field of their own | The log already holds the order of both, so no other record needs a new field |
| The first `start` write of a turn on the path counts, and without IDs the latest one | On the path, a second one comes from the middle of the turn. Without IDs, it may be a replay after a load, which replaces the first try |
| A path that stops partway keeps the earlier turns, with a warning | Those turns are most often part of the game, and a report without them would lose its start |
