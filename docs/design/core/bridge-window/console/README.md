# Console

How the console drives the bridge from a terminal, through the same control layer as the window: one screen of status, log lines, and keys, drawn on the full screen or printed as lines. Part of the [bridge window](../README.md).

| File | Covers |
| --- | --- |
| [keys.md](keys.md) | The status line, the keys, and how the focus passes from one key reader to the next |
| [limits-menu.md](limits-menu.md) | The **Limits** menu, and the lines the line console holds while a menu asks |
| [full-screen/](full-screen/README.md) | The full screen: its layout, the menus in its pane, its log pane, its header, and the terminal it takes over |

## Screen

The console draws one screen from two sources:

- the control layer's status, which gives the header and the footer,
- the pane, `ConsolePane` in `src/control/console/pane.ts`, which keeps the log lines with their levels and numbers.

The logger writes each console line to the pane from the bridge's start, so the pane holds the lines from before the console starts too. Two renderers draw the screen:

- the full-screen console, `openFullScreen` in `src/control/console/full-screen.ts`, which draws the whole terminal again on each new line and each status change,
- the line console, whose `printLines` prints each new pane line through `consoleOutput`, and whose `showStatus` prints the status lines when what they show changes.

The key table, the menus, and the status come from one place in `src/control/console/`, so the line console has no keys, menus, or status of its own. Nothing else in the console writes to the terminal.

## Fallback

The bridge uses the line console in place of the full screen in these cases:

- with `--end-turn-only` and no terminal,
- when the output isn't a terminal, such as piped output, which would hold the escape codes as text,
- with `--mcp`, whose console reads no keys, until the console's **Main menu** chooses MCP,
- with `--plain`, for a terminal that draws the full screen badly or a person who wants the terminal's own scrollback,
- when the terminal is smaller than the menus need at the start: the header with every link down, the footer, and the rows the line console gives a menu with its [window](../../picker/terminal-menus.md#menus-and-questions), `MENU_ROWS`.

The line console with `--plain` reads the same keys and asks the same menus as the full screen. `frontEnd` in `src/control/front-end.ts` picks the renderer with the front end, as its `screen`. With `--window`, the bridge prints lines, which the app reads.

The size check needs the header and the footer from the status at the start, so `openFullScreen` makes it, after `frontEnd`. It refuses a terminal smaller than `rowsNeeded` in `src/control/console/layout.ts`, and the bridge logs `line_console` with the rows it needs.

A terminal that shrinks below that size during a run shows a line that asks for a larger terminal, in place of the layout, and draws the layout again once it is large enough. The console keeps one renderer for the whole session.

## Decisions

| Decision | Reason |
| --- | --- |
| One screen, drawn by two renderers | The full-screen console and the line console show the same header, lines, and keys. Keys or menus kept in each would drift, so `--plain` could offer a key the full screen doesn't |
| The screen's status comes from the control layer, not from a copy in the console | The control layer already holds the status and announces each change. A copy could fall out of step, and the header lays out its parts at the terminal's width, so lines formatted ahead don't fit |
| The bridge draws the screen itself with ANSI escape codes, with no TUI library | Ink renders with React, which the CommonJS executable bundle would carry for one screen. blessed is unmaintained. The layout is one pure function, small to write and test |
| The line console stays as the fallback | A run with no terminal, such as a script or a piped output, has no screen to draw on. `--plain` keeps a way out for a terminal that draws the full screen badly |
| A terminal that shrinks keeps the full-screen console | Switching renderers mid-run would move the log lines from the pane into the normal screen, or lose them. A line that asks for a larger terminal is enough until it grows |
