# Terminal menus

How a menu and a text question draw in the terminal and read its keys. Part of the [model picker](README.md).

## Menus and questions

`askMenu` in `src/model/menu.ts` draws a menu that the arrow keys and Enter answer. It reads them with `readKeys`, which the [console](../bridge-window/console/README.md)'s keys share. Page Up, Page Down, Home, and End jump.

A menu fits the rows its drawing gives it at each draw: `MENU_ROWS` in the line console, and the pane's height in the full screen. Every row shows when they fit under the heading.

A longer list scrolls in a window, `windowSize`, with a more marker above it and below it. Each marker counts the rows out of sight that way, such as `↑ 3 rows above`, as the full screen's [count rows](../bridge-window/console/full-screen/log-pane.md) do. A marker with no rows that way is a blank row, so the menu keeps its height.

- **Window.** `fitMenu` moves the window just far enough to show the selected row, and no further down than a full window, so a window that grows on a resize shows no blank rows.
- **Pages.** Page Up and Page Down move by the window of the last draw.

A menu names the row that Esc returns as its back row, and its heading then names Esc:

- **Back row.** A menu with a **Back** row, such as the console's [Limits menu](../bridge-window/console/limits-menu.md#limits-menu), names that row.
- **No row.** A menu that goes back with no row of its own, such as the [picker's](menus.md) menus after **Run mode**, names the row past its last label.
- **None.** A menu with no back row ignores Esc, such as the console's [**Main menu**](../bridge-window/console/README.md#main-menu), or **Run mode** with **Quit**.

`askText` beside it asks for a line of text, such as a limit's value, with the question above the typed text and an optional warning above the question. With `masked`, it shows a `*` for each character in place of the text, for an API key.

A key types its text when that is one printable character, and Backspace removes the last character, an emoji or an accented letter whole. A paste arrives as one key for each character, so it types as keys do.

Enter answers, Esc goes back, and Ctrl+C cancels, as in a menu. It holds the console's other lines as a menu does.

Each menu and question draws through a drawing that the `Terminal` opens, as the [full-screen console](../bridge-window/console/full-screen/layout.md#drawing) says.

In the line console, each key press draws the menu over the last drawing. A line wider than the terminal wraps onto more rows, such as a model with its price in a narrow panel, so the drawing counts the rows each line fills at the terminal's width, by each character's [width](../bridge-window/console/full-screen/layout.md#character-width).

While a menu asks, the line console's drawing holds the console's other lines, as [held output](../bridge-window/console/limits-menu.md#held-output) says.

## Raw mode

`readKeys` turns the terminal's raw mode on the first time anything reads keys, and leaves it on, with stdin reading, until `closeKeys`. Each reader only adds and removes its listener on stdin.

- **Ctrl+C.** Raw mode makes Ctrl+C a key, not a signal. A reader takes it as a cancel. When no reader listens, such as during a start's resync, the terminal passes it to its `interrupt`, which `processTerminal` takes. The bridge's `interrupt` stops the run and exits, as the [console](../bridge-window/console/keys.md#status-line-and-keys) says.
- **Exit.** The bridge calls `closeKeys` on exit, so the terminal gets its mode back. `scripts/ask.ts` calls it once the picker ends, so the process exits by itself.

## Decisions

| Decision | Reason |
| --- | --- |
| Raw mode stays on for the session, not one read | Turning raw mode off and on around each key left the Windows console echoing the keys after a few presses,. No reader got a key again, and Ctrl+C no longer stopped the bridge. A probe that kept raw mode on read every key |
| Esc returns a menu's back row, and Ctrl+C still cancels | In the console, Ctrl+C stops the run and exits, so a menu opened during a run can't use it to go back. A menu with no back row ignores Esc, so a stray Esc never quits the bridge from the picker |
| A menu can go back with no row, through a back row past its last label | The picker's menus after **Run mode** go back one menu. A **Back** row in each would add a row to every model list, and the heading already names Esc. The `Ask` type stays one row number |
| A menu's more markers count the rows out of sight, in the log pane's format | A count says how far the list goes, and the full screen's pane shows one format for what is out of sight, whether log lines or menu rows |
| A long menu scrolls in a window, not pages | The newest models come first and the menu starts on the saved choice, so most picks need little scrolling |
| The line console gives a menu 8 rows, a window of 5 | The line console draws below the log, so the terminal scrolls when a menu is taller than the panel. 10 rows in the window didn't fit VS Code's default terminal panel |
| A menu takes the rows from its drawing at each draw, through a render, not lines | The full screen's pane changes height on a resize while a menu asks. A render lets the drawing ask again at the new height with no key, and the code that asks needs no terminal size |
| The menu uses `node:readline`, with no prompt package | Raw mode and keypress events are in Node. The menu is short, and its logic is tested without a terminal |
