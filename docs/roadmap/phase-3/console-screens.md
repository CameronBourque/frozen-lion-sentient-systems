# Console screens

Show the **Limits** screen and the setup menus in the full-screen console's pane, with one key reader for the session. Part of [phase 3](README.md).

## Tasks

1. **Focus.** Run one key reader for the session, which passes each key to the screen in the pane, or else to the footer's keys, as [console/keys.md](../../design/core/bridge-window/console/keys.md#keys-and-focus) describes. Commit: `feat(core): pass the console keys to the screen in the pane`.
2. **Limits screen.** The **Limits** menu fills the pane's height in place of its window, and Esc brings the log lines back. Commit: `feat(core): show the limits screen in the console's pane`.
3. **Setup menus.** The setup menus fill the pane, with the same top and bottom rows as the log pane when there are more rows. Esc goes back one menu. Commit: `feat(core): show the setup menus in the console's pane`.

## Done when

Tests cover keys that reach the screen and not the footer, and a menu with more rows than the pane. In a running game, `l` and Esc swap the pane, and `e` walks the setup menus in the pane, with Esc back one menu.

## Record

- [design/core/bridge-window/console/full-screen/layout.md](../../design/core/bridge-window/console/full-screen/layout.md#screens-in-the-pane): the screens in the pane and the focus.
- [design/core/bridge-window/console/limits-menu.md](../../design/core/bridge-window/console/limits-menu.md#held-output): held output only in the line console.
