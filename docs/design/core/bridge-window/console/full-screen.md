# Full-screen console

How the full-screen console fills the terminal: a header at the top, a pane of log lines or a menu, and a footer of keys at the bottom. Part of the [console](README.md).

## Layout

`statusScreen` in `src/control/console/console.ts` gives both renderers the status's part of the screen: the header's lines and a label for each key that acts. The line console prints them as [keys.md](keys.md#status-line-and-keys) shows, with the keys on one line.

The full-screen console draws the screen from top to bottom:

- the header, the status line and the spend line,
- the pane, which fills the rows between the header and the footer,
- the footer, the keys that act in the phase, from the status's `actions`.

`layoutScreen` in `src/control/console/layout.ts` lays out the rows from the screen and the terminal's size, so the tests check the rows with no terminal:

- It gives exactly one row for each of the terminal's rows, so each draw covers the whole screen.
- The pane shows the newest log lines from its bottom, with blank rows above when there are too few. A question's drawing starts at the pane's top instead, and is cut at its bottom.
- The footer packs the keys into rows and breaks only between keys, so a narrow terminal gives it more rows and hides no key. A key wider than a row wraps on its own.
- When the pane can't fit the tallest menu, `MENU_ROWS` in `src/model/menu.ts`, the rows show a warning that asks for a larger terminal in place of the layout. It names the rows the terminal needs at its width, since a narrow terminal wraps the header and the footer onto more rows.
- Each row keeps its line's level, so the full screen colours warnings and errors as it draws them, since it writes every row to one output.

It splits each line at its line breaks, and wraps each part to the width itself with `wrapLine` in `src/console-width.ts`, which measures each character's width, so a wide character never pushes a row past the edge.

A character is a grapheme, split by `Intl.Segmenter`, so an emoji joined from several code points or a letter with its accent is one character. Its width is 2 columns for East Asian wide and full-width characters and emoji, 0 for marks and control characters with no letter, and 1 for the rest.

An ambiguous-width character, such as U+2019, is 1 column, as Windows Terminal and the VS Code terminal draw it. A wide character that doesn't fit at a row's end starts the next row, as the terminal draws it.

## Drawing

Each question opens a drawing with `drawing()` on the `Terminal` in `src/model/menu.ts`. It shows its lines with the drawing's `draw(lines)` on each key, and ends it with `close()` once it is answered, so the menus never move the cursor themselves:

- **Line console.** `lineDrawing` holds the console's other lines from the start, and `draw` draws over the last drawing, up to its first row, then clears below. `close` releases the held lines.
- **Full-screen console.** `draw` puts the lines in the pane in place of the log lines. While a question shows, the footer shows no keys, since the question reads them. When drawings nest, the pane shows the newest one, and the one under it once it closes.

  A `close` leaves the question in the pane until the next one draws over it. The log lines and the keys come back with `showLog`, once the console's key reader takes the keys again.

`menuLines` and `textLines` already give their lines with no terminal, so the menus and the text question keep their code. The picker, the **Limits** menu, and the text question draw in the pane with no change to the code that asks.

## Terminal

The console enters the terminal's alternate screen and hides the cursor, as a full-screen program such as `vim` does. It redraws on the output's `resize` event, so the layout follows the terminal's size, and the warning gives way to the layout once the terminal is large enough.

Each draw writes every row at its own position, and clears the row first, so a shorter row leaves nothing of the last draw. No row ends in a line break, which would scroll the screen at its bottom row.

The console leaves the alternate screen, shows the cursor, and turns raw mode off on each exit: a quit, Ctrl+C, an exit at once, and an uncaught error. It writes them in the `exit` handler with `fs.writeSync` to the output's file descriptor, since an `exit` handler runs no later write.

On an uncaught error, a handler for `uncaughtException` leaves the screen, then prints the error and exits with code 1. Node prints an uncaught error before the `exit` event, so without the handler the error would print on the alternate screen and leave with it.

After it leaves, it prints the header's lines and the log file's path, since the alternate screen took the log lines with it. They print once, after an uncaught error too, whose handler leaves the screen before the `exit` handler prints them.

## Log pane

The pane keeps the newest 1000 log lines in memory. The [log file](../../bridge/logs.md) keeps every line, so the pane drops the oldest ones.

PgUp and PgDn scroll it a page, and Home and End go to the oldest and newest lines it keeps. While it is scrolled up, new lines don't move it, and a row at its bottom counts the lines below. End goes back to following the newest line.

## Screens in the pane

The **Limits** menu and the setup menus fill the pane's height in place of the menu's window, with the same top and bottom rows as the log pane when there are more rows. Esc goes back one menu.

The log lines keep arriving while a menu shows, and wait in the pane, so the full-screen console holds no output. [Held output](limits-menu.md#held-output) stays for the line console.

## Header

The header redraws on each status change, the spend too, since a redraw of its rows costs nothing on screen. It replaces the line console's status lines, so the full-screen console has no Enter key to print them.

When the terminal is too narrow for every part, the header drops parts from the right, and the spend and the phase stay.

## Decisions

| Decision | Reason |
| --- | --- |
| Character widths come from a short table of East Asian wide ranges and the emoji properties, with no width package | No regular expression property gives the East Asian width, and the wide ranges outside the emoji are fixed blocks. A package is more than a few tested lines need |
| The footer breaks between keys, and keeps them all | A label split across rows reads as two keys. A key left off would act with nothing to show it |
| Rows keep their level, and colour comes after the layout | `wrapLine` measures text, so an escape code in a row would count as columns. The full screen can't send warnings to stderr, which would draw over the alternate screen, so the colour is what sets them apart |
| Menus draw through a drawing the `Terminal` opens, not by moving the cursor | A menu that moves the cursor up breaks the alternate screen. The drawing lets the line console keep its drawing and the full screen put the menu in the pane, with no change to the code that asks |
| The full screen brings the log lines back when the console reads its keys again, not when a question closes | Only the key reader knows that a menu is done. A question's `close` comes before the next question of the same menu, so the log lines would flash between them |
| A drawing has a start and a `close`, and the line console's hold is part of it | The line console holds its other lines only while a question shows, and the full screen brings the log lines back when it ends. Both need the question's start and end, so the `Terminal` has no `hold` of its own |
| The alternate screen, redrawn whole, not a scroll region in the normal screen | A scroll region keeps the terminal's scrollback, but each terminal moves lines into it differently and many reset the region on resize. A full redraw looks the same in each terminal that runs `vim` |
| The exit handler leaves the screen with `fs.writeSync` | Writes to a terminal are asynchronous on Windows, and an `exit` handler runs no later write, so a `process.stdout.write` there could leave the terminal on the alternate screen |
| An uncaught error leaves the screen before it prints | Node prints an uncaught error before the `exit` event, so the error would print on the alternate screen and leave with it |
| The layout needs room for the tallest menu, not only for the header and the footer | A menu can open at any key, and one cut at the pane's bottom would hide its selected row. A layout that changed when a menu opened would jump |
| PgUp, PgDn, Home, and End scroll, and the mouse wheel doesn't | The wheel needs mouse reporting, which turns off the terminal's own text selection in most terminals, so nobody could copy a log line |
