# Console screens

Show the **Limits** screen and the setup menus in the full-screen console's pane. Part of [phase 3](README.md).

## Tasks

1. **Limits screen.** Each draw gives the question its rows. The line console gives the menu's window, and the full screen the pane's height, on each resize too. The **Limits** menu fills the pane, and Esc shows the log lines. Commit: `feat(core): show the limits screen in the console's pane`.
2. **Setup menus.** The setup menus fill the pane, with the same top and bottom rows as the log pane when there are more rows. Esc goes back one menu. Commit: `feat(core): show the setup menus in the console's pane`.

## Done when

Tests cover a menu with more rows than the pane, and a menu drawn again at a new height. In a running game, `l` and Esc swap the pane, and `e` walks the setup menus in the pane, with Esc back one menu.

## Record

- [design/core/bridge-window/console/full-screen/layout.md](../../design/core/bridge-window/console/full-screen/layout.md#screens-in-the-pane): the screens in the pane, and the rows a drawing gives its question.
- [design/core/picker/terminal-menus.md](../../design/core/picker/terminal-menus.md#menus-and-questions): a menu's window at the rows it is given.
- [design/core/bridge-window/console/limits-menu.md](../../design/core/bridge-window/console/limits-menu.md#held-output): held output only in the line console.
