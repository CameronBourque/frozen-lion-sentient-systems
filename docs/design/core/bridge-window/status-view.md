# Status view

What the window shows while a run plays, and where each part comes from. Part of the [bridge window](README.md).

## Contents

While a run plays, the window shows:

- the turn and the player whose turn it is,
- the turns the session played against the turn count, as [control/limits.md](control/limits.md#status) says,
- each agent action and its reason, from the `action` records in the [log](../logs.md),
- the session's tokens and cost against the session limits,
- the newest log lines, with warnings and errors marked.

The page gets each one from the [control layer](control/README.md)'s events. It keeps the newest 500 log lines, and the log file keeps them all.

## Decisions

| Decision | Reason |
| --- | --- |
| The status view reads the log records the bridge already writes | The `action` and `model_call` records hold each reason and each call's cost, so the view needs no second source that could disagree with the log |
| The page keeps only the newest 500 log lines | A long run writes thousands of lines, and the page's memory comes from the game's. The log file keeps the full record |
