# Finished branch

How the evaluation tells the branches of a game apart, so a turn that a load undid stays out of the report. The [metrics line](metrics-line.md) and the log give the IDs it follows.

You can play to turn 20, load turn 10, and play to turn 15. The game that finished then has turns 1 to 10 from the first try and turns 11 to 15 from the second. The report covers those 15 turns.

## Path

Each metrics line holds the [checkpoint ID](../memory.md#checkpoint-ids) that the game's next save takes. Each `checkpoint` record in the [log](../core/bridge/logs.md) holds such an ID and the ones before it.

The evaluator starts at the ID of the last win: the last metrics lines with an `ending`, in the order of the game's files. In a game that nobody has won, it starts at the last metrics line. It goes back through those records to the oldest ID it knows. The IDs on the way are the path.

A load gives the game a new ID that follows the loaded save's. What was played between that save and the load has other IDs, so it is off the path.

A win uses up an ID too. What you play after it, with **Just One More Turn** or from an earlier save, is off the path, and the report warns that it leaves those turns out. When you win again after playing on, the path starts at the later win and goes back over the first one.

`src/evaluation/branch.ts` finds the path and picks the lines and records on it.

## What counts

- **Metrics lines.** A line counts when its ID is on the path. For each turn, the first `start` write and the last `final` write count. A second `start` write comes from a load in the middle of the turn, so the first one is the turn's real start.
- **Log records.** The records hold no ID, so each takes the one of the last `checkpoint` record before it in its file. The turns that ended and the state sizes on the path set the [snapshots](skill-measure/report.md#snapshot-turns).
- **Reliability.** The [reliability numbers](skill-measure/reliability.md#records-and-turns) count every record, on the path or not, because the agent played those turns and they cost tokens.

## Missing IDs

- **When the line that the path starts at has no ID,** as in a game from before the IDs, every line and record counts. The latest write of each turn and point replaces the earlier ones.
- **When the path stops partway,** the turns before its first turn count in that same way, and the report warns. This happens when a game began before the IDs, or when the bridge was off for a load and a save, so no record joins the two parts.
- **A log record before its file's first `checkpoint` record has no ID,** so it doesn't count from the path's first turn on. A file can start with a load, and the ID of the file before it would then be wrong.

## Decisions

| Decision | Reason |
| --- | --- |
| The path starts at the last win, when there is one | A load to look at an earlier turn, or a few turns more after the end, would otherwise drop the finished game. To evaluate a later try that nobody won, leave out the log file with the win |
| With no win, the path starts at the last metrics line, not at the highest turn | A load can go back, so the game can finish on a lower turn than an undone branch reached |
| The log records take their ID from the `checkpoint` records, not from a field of their own | The log already holds the order of both, so no other record needs a new field |
| The first `start` write of a turn on the path counts, and without IDs the latest one | On the path, a second one comes from the middle of the turn. Without IDs, it may be a replay after a load, which replaces the first try |
| A path that stops partway keeps the earlier turns, with a warning | Those turns are most often part of the game, and a report without them would lose its start |
