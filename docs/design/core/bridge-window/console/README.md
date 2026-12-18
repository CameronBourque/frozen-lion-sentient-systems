# Console

How the console drives the bridge from a terminal, through the same control layer as the window: one screen of status, log lines, and keys, drawn on the full screen or printed as lines, and the **Main menu**. Part of the [bridge window](../README.md).

| File | Covers |
| --- | --- |
| [keys.md](keys.md) | The status line, the keys, and how the focus passes from one key reader to the next |
| [limits-menu.md](limits-menu.md) | The **Limits** menu, and the lines the line console holds while a menu asks |
| [mcp-screens.md](mcp-screens.md) | **Connection help**, which shows the MCP configuration, its keys, and the log lines while an MCP client plays |
| [full-screen/](full-screen/README.md) | The full screen: its layout, the menus in its pane, its feed pane, its header, and the terminal it takes over |

## Screen

The console draws one screen from two sources:

- the control layer's status, which gives the header and the footer,
- the [feed](../page/feed/lists.md), whose records the line console prints as the logger writes them, and whose lists the full screen's [feed pane](full-screen/feed-pane.md) shows.

The feed holds the records from the bridge's start, so the full screen shows the lines from before the console starts too. Two renderers draw the screen:

- the full-screen console, `openFullScreen` in `src/control/console/full-screen.ts`, which draws the whole terminal again on each new line and each status change,
- the line console, which prints each record the logger writes through `consoleOutput`, and the status lines when what they show changes.

The key table, the menus, and the status come from one place in `src/control/console/`, so the line console has no keys, menus, or status of its own. Nothing else in the console writes to the terminal.

## Screens

The console shows what the [connection](../control/session.md#connection) in the status says, as the window's [screens](../page/screens.md) do. It opens on the saved connection, or the **Main menu** with none saved. Before each key read, `readConsoleKeys` in `src/control/console/console.ts` reads the connection:

- **`none`.** It asks the [**Main menu**](#main-menu).
- **`agent`.** It shows the log lines and the run's [keys](keys.md). With no setup applied, it first waits for the [saved setup](../launch.md#saved-setup), then walks the [picker](../../picker/menus.md) if none was applied. **Back**, or Esc in **Run mode**, returns to the **Main menu** with the `main-menu` command.
- **`mcp`.** When the connection becomes MCP, it shows [**Connection help**](mcp-screens.md#connection-help-screen), then the log lines and the keys that act.

Esc returns to the **Main menu** from the run's screen while no run plays, and from MCP's log screen, as [keys.md](keys.md) says.

The **Main menu** and the picker are questions that the key reader asks itself, so they read the keys alone, as [keys and focus](keys.md#keys-and-focus) says.

## Main menu

`askMainMenu` in `src/control/console/main-menu.ts` asks "Who plays the turns?", with a row for each connection and a **Quit** row. Each connection's row shows its name and what plays its turns, from `CONNECTIONS` in `src/control/views/connections.ts`, which the window's [**Main menu**](../page/screens.md#main-menu) reads too.

- **Start row.** The menu starts on the saved connection, which a return to the menu keeps, so Enter chooses the last one again.
- **Choice.** A connection's row runs the `connect` command, as the window's buttons do, so the next launch opens on it. A refused choice logs its errors as a warning, and the menu asks again.
- **Leaving.** **Quit** quits the bridge, as `q` does. The menu has no back row, so Esc does nothing, and Ctrl+C means what it means anywhere in the console.
- **Drawing.** The full screen draws it in the pane under the header, and the line console asks it in its menu rows, so `--plain` gets the same menu.

## Fallback

The bridge uses the line console in place of the full screen in these cases:

- with `--end-turn-only` and no terminal,
- when the output isn't a terminal, such as piped output, which would hold the escape codes as text,
- with `--plain`, for a terminal that draws the full screen badly or a person who wants the terminal's own scrollback,
- when the terminal is smaller than the menus need at the start: the header with every link down, the footer, and the rows the line console gives a menu with its [window](../../picker/terminal-menus.md#menus-and-questions), `MENU_ROWS`.

The line console with `--plain` reads the same keys and asks the same menus as the full screen. `frontEnd` in `src/control/front-end.ts` picks the renderer with the front end, as its `screen`. With `--window`, the bridge prints lines, which the app reads.

The size check needs the header and the footer from the status at the start, so `openFullScreen` makes it, after `frontEnd`. It refuses a terminal smaller than the rows the layout needs, and the bridge logs `line_console` with the rows it needs.

A terminal that shrinks below that size during a run shows a line that asks for a larger terminal, in place of the layout, and draws the layout again once it is large enough. The console keeps one renderer for the whole session.

## Decisions

| Decision | Reason |
| --- | --- |
| One screen, drawn by two renderers | The full-screen console and the line console show the same header, lines, and keys. Keys or menus kept in each would drift, so `--plain` could offer a key the full screen doesn't |
| The screen's status comes from the control layer, not from a copy in the console | The control layer already holds the status and announces each change. A copy could fall out of step, and the header lays out its parts at the terminal's width, so lines formatted ahead don't fit |
| The bridge draws the screen itself with ANSI escape codes, with no TUI library | Ink renders with React, which the CommonJS executable bundle would carry for one screen. blessed is unmaintained. The layout is one pure function, small to write and test |
| The line console stays as the fallback | A run with no terminal, such as a script or a piped output, has no screen to draw on. `--plain` keeps a way out for a terminal that draws the full screen badly |
| The console picks its screen from the connection in the status, before each key read | The bridge holds the connection, as in the window, so the console keeps no screen of its own. One check before each read covers the launch, a return from the picker, and each later switch |
| The built-in agent walks the picker when no setup is applied, and the launch has no setup step | One path covers a launch on the saved agent and a choice from the **Main menu**. Leaving the picker returns to the **Main menu** in place of quitting, so the user can still choose MCP |
| The **Main menu** has a **Quit** row and ignores Esc | It is the console's first screen, so Esc has nothing to go back to. The footer hides the keys while a menu reads them, so a row shows how to leave |
| Both front ends name the connections from one table in the bridge | A connection with two names in two front ends would read as two things. The window's page already reads the status summary from the bridge, so it reads the table the same way |
| A terminal that shrinks keeps the full-screen console | Switching renderers mid-run would move the feed from the pane into the normal screen, or lose it. A line that asks for a larger terminal is enough until it grows |
