# Checkpoint ID in metrics

Tell the branches of a game apart in its evaluation. Part of [phase 4](README.md).

Today, the review keeps [the latest write of each turn](../../design/evaluation/metrics-line.md#decisions). After a load, it still counts later turns that the load undid.

## Tasks

1. **Field.** Add the ID that the game's next save will take to each metrics line, in `src/metrics/metrics-file.ts`. Commit: `feat(core): add the checkpoint ID to the metrics line`.
2. **Branch.** In `src/evaluation/game-data.ts`, start at the last line's ID and go back through the logged IDs to the start of the game. Keep only the lines on that path. A log with no IDs reads as it does today. Commit: `feat(core): evaluate only the branch that finished`.

## Done when

You play to turn 20, load turn 10, and play to turn 15. The report covers turns 1 to 15, with turns 11 to 15 from the second branch.

## Record

- [design/evaluation/metrics-line.md](../../design/evaluation/metrics-line.md#turns-and-failures): the field, and how the review follows a branch.
