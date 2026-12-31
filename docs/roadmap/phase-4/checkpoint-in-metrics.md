# Checkpoint ID in metrics

Tell the branches of a game apart in its evaluation. Part of [phase 4](README.md).

Today, the review keeps [the latest write of each turn](../../design/evaluation/metrics-line.md#decisions). After a load, it still counts later turns that the load undid.

## Tasks

1. **Field.** Return the ID that the game's next save will take from `SentientSystems_GetMetrics()`, so no save can come between the ID and the numbers. Add it to each metrics line, in `src/metrics/metrics-file.ts`.

   Leave it out when the game has none, so older files still parse. Commit: `feat(core): add the checkpoint ID to the metrics line`.
2. **Branch.** In `src/evaluation/`, start at the last metrics line's ID and go back through the `checkpoint` records to the start of the game. Commit: `feat(core): evaluate only the branch that finished`. Follow these rules:

   - Keep only the metrics lines with an ID on that path. For each turn, keep the first `start` write and the last `final` write.
   - Give each log record the ID of the last `checkpoint` record before it. Take the snapshot turns and each snapshot's state size only from the records on the path.
   - Keep every record in the whole game's [reliability numbers](../../design/evaluation/skill-measure/reliability.md#records-and-turns) and in the tokens per byte.
   - When the path stops at an ID with no earlier record, read the turns before the path's first turn as today, and warn.
   - When the last line has no ID, read the whole game as today.
3. **Loaded turn.** In `src/agents/turn-signal.ts`, write the `start` lines of the turn that a load lands on again. An autosave can finish before its turn's lines are written, and those lines are then off the branch. Commit: `fix(core): write the metrics of a loaded turn again`.

   This task comes after the branch, because the review would otherwise keep a write from the middle of the turn over the one from its start.
4. **Win.** When a team wins, use up the game's checkpoint ID as a save does, so what you play after the win has another ID. An agent's defeat uses none, because the game goes on.

   Send the ID with the `GAME_OVER` line, give it to the `final` metrics lines, and copy the agents' memory under it. Commit: `feat(core): give each win its own checkpoint`.
5. **Finish.** Start the path at the last metrics line with an `ending`, or at the last line of a game that nobody has won. A load after a win then leaves the win in the report. Commit: `feat(core): evaluate the game up to its last win`.
6. **Any checkpoint.** End a report at the checkpoint that you name with `--at`: a save, a win, or the last turn played. List them with `--list`. Commit: `feat(core): evaluate a game up to any checkpoint`.

## Done when

- You play to turn 20, load turn 10's autosave, and play to turn 15. The report covers turns 1 to 15, with turns 11 to 15 from the second branch. Turn 10 has its measures.
- You do the same with a save from the middle of turn 10. Turn 10's measures come from its start, before the save.
- You win a game, close the end screen with **Just One More Turn**, and play a turn. Then you load a save from before the win and play a turn. The report ends at the win, and the bridge has a memory snapshot of it. With `--at latest`, it ends at the turn after the load.
- The report on a game from before the checkpoint IDs is the same as before this step.

## Record

- [design/evaluation/metrics-line.md](../../design/evaluation/metrics-line.md#turns-and-failures): the field, how the review follows a branch, which write of a turn it keeps, and the loaded turn.
- [design/evaluation/skill-measure/report.md](../../design/evaluation/skill-measure/report.md#snapshot-turns): the snapshot turns of the branch.
- [design/evaluation/skill-measure/reliability.md](../../design/evaluation/skill-measure/reliability.md#windows): the undone turns after the last snapshot, which count only in the whole game's numbers.
- [design/evaluation/skill-measure/state-size.md](../../design/evaluation/skill-measure/state-size.md#tokens-per-byte): the state size of the branch.
- [design/memory.md](../../design/memory.md#checkpoint-ids), [design/core/mod/game.md](../../design/core/mod/game.md#checkpoint-id), and [design/core/mod/lines/load-and-end.md](../../design/core/mod/lines/load-and-end.md#game-over-lines): the ID that a win uses.
- [design/core/bridge/logs.md](../../design/core/bridge/logs.md): `checkpoint` as an event that the evaluator reads back.
