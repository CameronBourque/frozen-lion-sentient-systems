# Full-screen console layout

Draw the console on the terminal's whole screen, with the log lines in a pane and the key line at the bottom, and keep the line console as the fallback. Part of [phase 3](README.md).

## Tasks

1. **Layout.** Add a pure function that lays out the screen's rows from the log lines, the key line, and the terminal's size, as [full-screen-console.md](../../design/core/bridge-window/full-screen-console.md#layout) describes. It wraps each line to the width and measures each character's width.

   Commit: `feat(core): lay out the full-screen console`.
2. **Screen.** Enter the alternate screen, hide the cursor, and draw the layout on each new log line, with the status lines in the log pane as the line console prints them. Leave the screen and turn raw mode off on each exit, an uncaught error too.

   After it leaves, print the last status lines and the log file's path.

   Commit: `feat(core): draw the console on the full screen`.
3. **Resize.** Draw the layout again on the output's `resize` event. Below the size the menus need, show a line that asks for a larger terminal in place of the layout. Commit: `feat(core): redraw the full-screen console when the terminal resizes`.
4. **Menus.** While a menu or a text question asks, leave the alternate screen, so the line menus ask as they do today with [held output](../../design/core/bridge-window/console.md#held-output), and enter it again when they close.

   [Console menus in the full screen](console-overlays.md) replaces this with boxes. Commit: `feat(core): ask the menus outside the full-screen console`.
5. **Fallback.** Use the line console with no terminal, with `--plain`, and in a terminal smaller than the menus need at the start, as [full-screen-console.md](../../design/core/bridge-window/full-screen-console.md#fallback) describes. Commit: `feat(core): fall back to the line console`.

## Done when

Tests cover the layout at several sizes, wide characters, and the fallback rules. In a running game, in Windows Terminal and in the VS Code terminal:

- the key line stays at the bottom while log lines arrive,
- a resize draws the layout again at the new size,
- the **Limits** menu and the picker ask and return to the full screen,
- a quit, Ctrl+C, and a thrown error each leave the terminal as it was, with raw mode off,
- `--plain` runs the line console.

## Record

- The layout, the terminal handling, and the fallback with `--plain`: [full-screen-console.md](../../design/core/bridge-window/full-screen-console.md).
- Which console the bridge picks: [console.md](../../design/core/bridge-window/console.md#without-a-terminal).
