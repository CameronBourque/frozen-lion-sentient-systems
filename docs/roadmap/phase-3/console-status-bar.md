# Console status bar

Show the run's status in a bar at the top of the full-screen console, in place of the status lines in the log pane. Part of [phase 3](README.md).

## Tasks

1. **Bar layout.** Add a pure function that lays out the status bar's row from the status and the width: the phase, the model, the turn, the turns left, and the spend against its limits.

   When the row is too narrow, it drops parts from the right, and the spend and the phase stay. Commit: `feat(core): lay out the console status bar`.
2. **Live bar.** Draw the bar at the top of the full-screen console, and redraw it on each status change, the spend too. The status lines no longer print in the log pane, and Enter leaves the key line there. Commit: `feat(core): show the run status in a bar in the full-screen console`.

## Done when

Tests cover the bar at several widths and phases. In a running game with a model, the spend in the bar changes after each model call, and the log pane shows no status lines.

## Record

Nothing new. [full-screen-console.md](../../design/core/bridge-window/full-screen-console.md#status-bar) already describes it.
