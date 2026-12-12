# Replay data

The numbers the game records on every turn for the graphs of its end screen, which the bridge writes to a file when it stops. They add counts the [metrics line](metrics-line.md) doesn't have, and a history that follows only the branch of play that finished.

## File

When the bridge stops after a turn in the loaded game, it writes the replay data next to the game's [log file](../core/bridge/logs.md), with the same name and the ending `.replay.json`.

It writes at the same point as the `final` metrics lines, on every stop: the stop key, a turn count, a spending limit, a stopped turn, or a [game over](../agents/turn-loop/stopping.md).

Each write holds the whole game so far, so it replaces the last one. A read or a write that fails logs `replay_failed` as a warning, and the stop goes on.

## Call

`SentientSystems_GetReplayData()` in `Scripts/Metrics/SentientSystemsCore_MetricsReplay.lua` reads the game's `GameSummary` as the Graphs tab does, from the game's first turn to the current one.

The bridge reads it with `writeReplay` in `src/metrics/replay.ts`, through the [stash](../core/mod/json.md#stash), and its schema is `REPLAY` there.

It gives each data set the game recorded values for, with its name, the label the Graphs tab shows, and each major player's turn and value pairs. The barbarians and the city-states are left out, as the end screen leaves them out. [replay-data.md](../../findings/state/replay-data.md) lists the data sets.

## Decisions

| Decision | Reason |
| --- | --- |
| The metrics lines stay the source for the measures | The replay data's yields are unrounded and from another point in the turn. It has no score categories, production, food, military strength, or victory progress, and the measures' targets are set against the metrics lines |
| The bridge reads the replay data once, when it stops | The game keeps the whole history in the save, so one read gives every turn. Reading it on every turn would only repeat the history |
| It's written on every stop, not only a game over | A run that stops at a turn count or a spending limit keeps its history too |
| Turn and value pairs, with no pair for a turn the game has no value for | The game has no value for some turns, such as the first or the current one in some data sets. A pair list keeps that apart from a value of 0 |
