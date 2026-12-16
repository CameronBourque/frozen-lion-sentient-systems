# Console header

Show the run's status in a header at the top of the full-screen console, with each limit as played over the limit. Part of [phase 3](README.md).

## Tasks

1. **Header layout.** Add a pure function that lays out the header's row from the [status summary](../../design/core/bridge-window/control/status-summary.md) and the width: the phase, the model, the turn, and each limit as played over the limit, such as `5/8 turns played`.

   A limit that isn't set shows the played amount alone. When the row is too narrow, it drops parts from the right, and the phase stays. Under the row, a line for each of the summary's links that is down, as the window's [link line](../../design/core/bridge-window/page/header.md#link-line) says.

   Commit: `feat(core): lay out the full-screen console's header`.
2. **Live header.** Draw the header from each status change, the spend too, in place of the status line. Commit: `feat(core): show the run status in the full-screen console's header`.

## Done when

Tests cover the header at several widths, in each run mode, with limits set and not set. In a running game with a model, the spend in the header changes after each model call.

## Record

- [design/core/bridge-window/console/full-screen/layout.md](../../design/core/bridge-window/console/full-screen/layout.md#header): the header.
