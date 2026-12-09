# Console log pane

Fill the full-screen console's pane with log lines that follow the feed, and scroll back through the lines it keeps. Part of [phase 3](README.md).

## Tasks

1. **Fill and follow.** The pane keeps the newest lines up to a cap and fills its height from the bottom, with space left only when there are too few lines. At the bottom, it follows each new line. Commit: `feat(core): fill the full-screen console's pane with log lines`.
2. **Scroll keys.** PgUp and PgDn scroll a page, and Home and End go to the oldest and newest lines. While the pane is scrolled up, new lines don't move it, and End follows the newest line again. Commit: `feat(core): scroll the full-screen console's log lines`.
3. **Edge rows.** While lines are above the pane, its top row counts them, and while lines are below, its bottom row counts them, up to 999 and then "999+". Each row shows only when there is more. Commit: `feat(core): count the lines above and below the console's pane`.

## Done when

Tests cover each scroll key, the cap, a pane with too few lines, and the counts at 999 and 1000. In a running game, PgUp holds the pane still while turns play, and End follows the newest line again.

## Record

- [design/core/bridge-window/full-screen-console.md](../../design/core/bridge-window/full-screen-console.md#log-pane): filling, following, and the edge rows.
