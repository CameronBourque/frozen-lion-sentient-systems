# Full-screen console layout

Draw the console on the terminal's whole screen, with a header, one pane, and a footer of keys, and keep the line console as the fallback. Part of [phase 3](README.md).

## Tasks

1. **Layout.** Add a pure function that lays out the screen's rows from the header, the pane's lines, the footer, and the terminal's size, as [full-screen-console.md](../../design/core/bridge-window/full-screen-console.md#layout) describes.

   It wraps each line to the width and measures each character's width. Commit: `feat(core): lay out the full-screen console`.
2. **Screen.** Enter the alternate screen, hide the cursor, and draw the layout on each change, with the status line as the header and the keys from the status's `actions` as the footer.

   Leave the screen and turn raw mode off on each exit, an uncaught error too, then print the last status line and the log file's path.

   Commit: `feat(core): draw the console on the full screen`.
3. **Resize and fallback.** Draw the layout again on the output's `resize` event, and below the size the menus need, show a line that asks for a larger terminal.

   Use the line console with `--plain`, with `--end-turn-only` and no terminal, and in a terminal too small at the start. It prints the same header, pane lines, and footer that the layout takes, as plain lines, and holds no keys, status, or menus of its own.

   Commit: `feat(core): redraw the full-screen console and fall back to the line console`.

## Done when

Tests cover the layout at several sizes, wide characters, and the fallback rules. `src/control/console/` has one key table and one set of screens, and the line console only prints what they give it.

In a running game, in Windows Terminal and in the VS Code terminal, the footer stays at the bottom while log lines arrive, a resize draws the layout again, and a quit, Ctrl+C, and a thrown error each leave the terminal as it was.

## Record

- [design/core/bridge-window/full-screen-console.md](../../design/core/bridge-window/full-screen-console.md): the layout, the terminal handling, and the fallback.
- [design/core/bridge-window/console.md](../../design/core/bridge-window/console.md#without-a-terminal): which console the bridge picks.
