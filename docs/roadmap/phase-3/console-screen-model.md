# Console screen model

Draw each menu through one drawing, measure each character's width, and print the line console from a pane of log lines, with no change on screen. Part of [phase 3](README.md).

## Tasks

1. **Drawing.** Replace `write`, `columns`, `hold`, and `drawLines` on the `Terminal` in `src/model/menu.ts` with `drawing()`, which each question opens, draws through, and closes.

   The line console's drawing holds the other lines and draws over its last drawing as menus draw today, as [full-screen-console.md](../../design/core/bridge-window/full-screen-console.md#drawing) describes. Commit: `refactor(core): draw each console question through a drawing`.
2. **Character width.** Add a function that measures a line's width by its graphemes, and one that wraps a line to a width, as [full-screen-console.md](../../design/core/bridge-window/full-screen-console.md#layout) describes. `screenRows` counts rows with it in place of code points. Commit: `feat(core): measure console text by character width`.
3. **Pane.** Keep the newest log lines with their levels in a pane in `src/control/console/pane.ts`, which the logger writes to, as [full-screen-console.md](../../design/core/bridge-window/full-screen-console.md#screen) describes. The header and the footer keep coming from the control layer's status.

   The line console prints each new pane line through `consoleOutput`, and the status lines as they print today. Commit: `refactor(core): print the line console from one screen`.

## Done when

Tests cover a wide character, a combining mark, an emoji, and U+2019 in the width and the wrap, the pane's cap, and the line console's output from the pane. In a running game, the console prints the same lines, status lines, and menus as before the step.

## Record

- [design/core/bridge-window/full-screen-console.md](../../design/core/bridge-window/full-screen-console.md): the screen, the drawing, and the character width.
- [design/core/picker/terminal-menus.md](../../design/core/picker/terminal-menus.md#menus-and-questions): menus that draw through a drawing, and rows counted by width.
- [design/core/bridge-window/console.md](../../design/core/bridge-window/console.md#status-line-and-keys): the status lines printed from the screen.
