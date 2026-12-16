# Console header

Show the run's status in a header at the top of the full-screen console, with each limit as played over the limit. Part of [phase 3](README.md).

## Tasks

1. **Header per console.** `statusScreen` gives the [status summary](../../design/core/bridge-window/control/status-summary.md) in place of the header's lines, and each console lays out its header from it. Nothing on screen changes. Commit: `refactor(core): let each console lay out its own header`.
2. **Header layout.** Add a pure function that lays out the header's rows from the status summary and the width: one row with the title, the phase, the model, the turn, and each limit as played over the limit, such as `5/8 turns`.

   A limit that isn't set shows the played amount alone, and a reached one adds "reached", such as `8/8 turns reached`.

   When the row is too narrow, it drops parts in a set order: the title first, then the limits not reached from the right, then the turn, then the model. The phase and a reached limit always stay.

   Under the row, a line for each of the summary's links that is down, as the window's [link line](../../design/core/bridge-window/page/header.md#link-line) says, cut to one row. With MCP, the row shows the turn alone.

   Draw it in the full screen in place of the line console's lines. The size check counts a row for each link, so a link that goes down never hides the pane. Lint refuses an export that only tests import, so the layout lands with its drawing.

   Commit: `feat(core): show the run status in the full-screen console's header`.
3. **Enter in the line console.** Enter, which prints the status lines, acts only in the line console. Commit: `feat(core): print the status with Enter only in the line console`.

## Done when

Tests cover the header at several widths, in each phase and connection, with limits set, not set, and reached, and with links down. In a running game with a model, the spend in the header changes after each model call.

## Record

- [design/core/bridge-window/console/full-screen/layout.md](../../design/core/bridge-window/console/full-screen/layout.md#header): the header.
