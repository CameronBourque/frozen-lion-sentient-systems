# Console screens

Show the **Limits** screen and the setup menus in the full-screen console's pane. Part of [phase 3](README.md).

## Tasks

1. **Limits screen.** Each draw gives the question its rows. The line console gives `MENU_ROWS`, and the full screen the pane's height. Each menu fills the pane, and Esc on the **Limits** menu shows the log lines. Commit: `feat(core): show the limits screen in the console's pane`.
2. **Setup menus.** In the full screen, the log pane's count rows take the place of a menu's more markers. Esc goes back one menu in the setup menus. Commit: `feat(core): show the setup menus in the console's pane`.

## Done when

Tests cover a menu with more rows than the pane, and a menu drawn again at a new height. In a running game, `l` and Esc swap the pane, and `e` walks the setup menus in the pane, with Esc back one menu.

## Record

- [design/core/bridge-window/console/full-screen/layout.md](../../design/core/bridge-window/console/full-screen/layout.md#screens-in-the-pane): the screens in the pane, and the rows a drawing gives its question.
- [design/core/picker/terminal-menus.md](../../design/core/picker/terminal-menus.md#menus-and-questions): a menu's window at the rows it is given, its count rows, and a back row with no row of its own.
- [design/core/picker/menus.md](../../design/core/picker/menus.md): Esc back one menu in the picker.
- [design/core/bridge-window/console/limits-menu.md](../../design/core/bridge-window/console/limits-menu.md#held-output): held output only in the line console.
