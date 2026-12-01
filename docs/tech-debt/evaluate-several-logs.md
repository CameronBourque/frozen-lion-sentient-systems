# Evaluate a game from several logs

`npm run evaluate` reads one log file, but a full game is split over several, so the report measures only part of the game.

This debt affects the [skill measure](../design/evaluation/skill-measure.md) of any game that spans a restart or a load, such as the MVP gate game.

## Now

- `writeReport` in `packages/core/bridge/src/evaluation/report.ts` takes one log file. `readGame` in `read-game.ts` reads that file and the metrics file next to it.
- The bridge opens a new log file each time it starts, in `main.ts`, and on each `load_ready` and `game_exit`, in `onLoadEvent` in `src/game-load.ts`. `metricsFilePath` in `src/metrics/metrics-file.ts` names the metrics file after the log file.
- A run stops at a run spending limit, at `--turns`, or at Ctrl+C, and a restart resumes the same turn, as [stopping.md](../design/agents/turn-loop/stopping.md) says. Each restart and each load of the save starts new files.
- `parseMetrics` in `game-data.ts` already keeps the last write of a turn that was played again, and `groupTurns` in `reliability.ts` counts a turn once at its last `turn_ended`.

## Proposal

Let `npm run evaluate` take several log files, or a folder, and join their records and metrics lines in time order before `measureGame` and `measureReliability` run. The report names every file it read. The code that handles a replayed turn then works across files too.

## Questions

- How does the evaluator know which files belong to one game? The user names them, or the files share a game ID once [checkpoint IDs](../glossary.md) exist.
- Where do the report files go when the game has several logs?
- Does a time gap between files, such as a day between runs, need its own note in the report?

## Done when

`npm run evaluate` with several log files of one game writes one report over all its turns, and a test covers a game split over two files with a replayed turn.
