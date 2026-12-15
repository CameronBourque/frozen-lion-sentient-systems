# Console screen model

Draw each menu through one drawing, measure each character's width, and print the line console from one screen, with no change on screen. Part of [phase 3](README.md).

## Tasks

1. **Drawing.** Replace `write`, `columns`, `hold`, and `drawLines` on the `Terminal` in `src/model/menu.ts` with `drawing()`, which each question opens, draws through, and closes.

   The line console's drawing holds the other lines and draws over its last drawing as menus draw today, as [full-screen-console.md](../../design/core/bridge-window/full-screen-console.md#drawing) describes. Commit: `refactor(core): draw each console question through a drawing`.
2. **Character width.** Add a function that measures a line's width by its graphemes, and one that wraps a line to a width, as [full-screen-console.md](../../design/core/bridge-window/full-screen-console.md#layout) describes. `screenRows` counts rows with it in place of code points. Commit: `feat(core): measure console text by character width`.
3. **One screen.** Hold the header's lines, the pane's lines, and the footer's line in one screen in `src/control/console/`, as [full-screen-console.md](../../design/core/bridge-window/full-screen-console.md#screen) describes. `showStatus` sets the header and the footer, and `consoleOutput` adds the pane's lines.

   The line console prints each new pane line, and the header and the footer when they change, as the status lines print today. Commit: `refactor(core): print the line console from one screen`.

## Done when

Tests cover a wide character, a combining mark, an emoji, and U+2019 in the width and the wrap, and the line console's output from a screen. In a running game, the console prints the same lines, status lines, and menus as before the step.

## Record

- [design/core/bridge-window/full-screen-console.md](../../design/core/bridge-window/full-screen-console.md): the screen, the drawing, and the character width.
- [design/core/picker/terminal-menus.md](../../design/core/picker/terminal-menus.md#menus-and-questions): menus that draw through a drawing, and rows counted by width.
- [design/core/bridge-window/console.md](../../design/core/bridge-window/console.md#status-line-and-keys): the status lines printed from the screen.
