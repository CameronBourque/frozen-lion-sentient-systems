# Console log pane

Scroll back through the lines the full-screen console's pane keeps, and count the lines above and below it. Part of [phase 3](README.md).

## Tasks

1. **View.** Number the pane's lines, and lay out the pane from a view that follows or holds a line's number, as [console/full-screen/log-pane.md](../../design/core/bridge-window/console/full-screen/log-pane.md) describes. The view follows until a key moves it. Commit: `refactor(core): lay out the console's pane from a view of its lines`.
2. **Scroll keys.** The key reader passes PgUp, PgDn, Home, and End to the full screen's pane before the key table, and they move the view. Commit: `feat(core): scroll the full-screen console's log lines`.
3. **Count rows.** Rows at the pane's top and bottom count the lines above and below it, up to 999 and then `999+`. Commit: `feat(core): count the lines above and below the console's pane`.
4. **Key labels.** The footer labels the scroll keys, and Home and End, only while each acts, from a table of the pane's keys. Commit: `feat(core): label the console pane's keys while they act`.

## Done when

Tests cover each scroll key, a PgDn that reaches the newest row and follows, a held line that the pane drops, a resize while scrolled up, each key's label with and without rows to move to, and the counts at 999 and 1000.

In a running game, PgUp holds the pane still while turns play, and End follows the newest line again.

## Record

- [design/core/bridge-window/console/full-screen/log-pane.md](../../design/core/bridge-window/console/full-screen/log-pane.md): the view, the scroll keys, the count rows, and the key labels.
- [design/core/bridge-window/console/keys.md](../../design/core/bridge-window/console/keys.md#status-line-and-keys): the scroll keys outside the key table.
