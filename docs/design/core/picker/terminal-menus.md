# Terminal menus

How a menu and a text question draw in the terminal and read its keys. Part of the [model picker](README.md).

## Menus and questions

`askMenu` in `src/model/menu.ts` draws a menu that the arrow keys and Enter answer. It reads them with `readKeys`, which the [console](../bridge-window/console/README.md)'s keys share. Page Up, Page Down, Home, and End jump. A list longer than 5 rows scrolls in a window, with a marker when there are more rows above or below.

A menu with a **Back** row, such as the console's [Limits menu](../bridge-window/console/limits-menu.md#limits-menu), names it as its back row, and Esc chooses it. The picker's menus have none, so Esc does nothing there.

`askText` beside it asks for a line of text, such as a limit's value, with the question above the typed text and an optional warning above the question.

A key types its text when that is one printable character, and Backspace removes the last character, an emoji or an accented letter whole. Enter answers, Esc goes back, and Ctrl+C cancels, as in a menu. It holds the console's other lines as a menu does.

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
| Esc chooses a menu's **Back** row, and Ctrl+C still cancels | In the console, Ctrl+C stops the run and exits, so a menu opened during a run can't use it to go back. A menu without **Back** ignores Esc, so a stray Esc never closes the picker |
| A long menu scrolls in a window of 5 rows, not pages | The newest models come first and the menu starts on the saved choice, so most picks need little scrolling. 10 rows didn't fit VS Code's default terminal panel |
| The menu uses `node:readline`, with no prompt package | Raw mode and keypress events are in Node. The menu is short, and its logic is tested without a terminal |
