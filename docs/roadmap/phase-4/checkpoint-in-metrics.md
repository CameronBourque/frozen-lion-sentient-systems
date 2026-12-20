# Checkpoint ID in metrics

Add the checkpoint ID to each metrics line, so a review can tell the branches of a game apart. Part of [phase 4](README.md).

The metrics file has one line for each player each game turn after [agent turns in a computer slot](agent-turns-in-computer-slot.md), so each line takes the ID of the game turn it was written in.

## Tasks

1. **Field.** Add the turn's checkpoint ID to each line in `src/metrics/metrics-file.ts`, and bump the line's schema version. Commit: `feat(core): add the checkpoint ID to the metrics line`.

## Done when

Each metrics line written after a checkpoint carries its ID, and a line from before checkpoint IDs still reads.

## Record

- [design/evaluation/metrics-line.md](../../design/evaluation/metrics-line.md): check that it names the field.
