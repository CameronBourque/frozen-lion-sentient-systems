# Console log scrolling

Scroll the full-screen console's log pane back through the lines it keeps. Part of [phase 3](README.md).

## Tasks

1. **Kept lines.** The log pane keeps the newest lines up to a cap and drops the oldest, as [full-screen-console.md](../../design/core/bridge-window/full-screen-console.md#log-pane) describes. Commit: `feat(core): keep the newest log lines in the full-screen console`.
2. **Scroll keys.** PgUp and PgDn scroll a page, and Home and End go to the oldest and newest lines. While the pane is scrolled up, new lines don't move it, and a row at its bottom counts the lines below. End follows the newest line again.

   Commit: `feat(core): scroll the full-screen console's log lines`.

## Done when

Tests cover each scroll key, the cap, and the count of new lines. In a running game, PgUp holds the pane still while turns play, and End returns to the newest line.

## Record

Nothing new. [full-screen-console.md](../../design/core/bridge-window/full-screen-console.md#log-pane) already describes it.
