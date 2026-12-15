# Full-screen console layout

Draw the console on the terminal's whole screen, with a header, one pane, and a footer of keys, and keep the line console as the fallback. Part of [phase 3](README.md).

## Tasks

1. **Layout.** Add a pure function that lays out the screen's rows from the [console screen model](console-screen-model.md)'s screen and the terminal's size, as [full-screen-console.md](../../design/core/bridge-window/full-screen-console.md#layout) describes. It wraps each line to the width with the screen model's wrap. Commit: `feat(core): lay out the full-screen console`.
2. **Screen.** Enter the alternate screen, hide the cursor, and draw the layout on each change of the screen. The full screen's `draw(lines)` puts a menu's lines in the pane, as [full-screen-console.md](../../design/core/bridge-window/full-screen-console.md#drawing) describes.

   Leave the screen and turn raw mode off on each exit, with `fs.writeSync` in the `exit` handler. An uncaught error leaves the screen before it prints. Then print the last status line and the log file's path.

   `frontEnd` picks the full screen in a terminal, and the line console with `--end-turn-only` and no terminal, and with `--mcp`. Commit: `feat(core): draw the console on the full screen`.
3. **Resize.** Draw the layout again on the output's `resize` event, and below the size the menus need, show a line that asks for a larger terminal. Commit: `feat(core): redraw the full-screen console on resize`.
4. **Plain console.** Add `--plain`, which picks the line console, and pick it too in a terminal too small at the start. Commit: `feat(core): add --plain, and use the line console in a small terminal`.

## Done when

Tests cover the layout at several sizes, wide characters, a menu drawn in the pane, and each fallback rule. `src/control/console/` has one key table and one set of screens, and the line console only prints what they give it.

In a running game, in Windows Terminal and in the VS Code terminal, the footer stays at the bottom while log lines arrive, and a resize draws the layout again. `e` and `l` draw their menus in the pane, and a quit, Ctrl+C, and a thrown error each leave the terminal as it was.

## Record

- [design/core/bridge-window/full-screen-console.md](../../design/core/bridge-window/full-screen-console.md): the layout, the terminal handling, and the fallback.
- [design/core/bridge-window/launch.md](../../design/core/bridge-window/launch.md#without-a-terminal): which console the bridge picks.
- [design/core/bridge/settings.md](../../design/core/bridge/settings.md): `--plain`.
