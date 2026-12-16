# Full-screen layout

How the full-screen console lays out its rows, measures each character, and puts a question's drawing, a screen, or the header on them. Part of the [full-screen console](README.md).

## Rows

`layoutScreen` in `src/control/console/layout.ts` lays out the rows from the screen and the terminal's size, so the tests check the rows with no terminal:

- It gives exactly one row for each of the terminal's rows, so each draw covers the whole screen.
- The pane shows the log lines from its [view](log-pane.md), from its bottom, with blank rows above when there are too few. A question's drawing starts at the pane's top instead, and is cut at its bottom.
- The footer packs the keys into rows and breaks only between keys, so a narrow terminal gives it more rows and hides no key. A key wider than a row wraps on its own.
- When the pane can't fit the tallest menu, `MENU_ROWS` in `src/model/menu.ts`, the rows show a warning that asks for a larger terminal in place of the layout. It names the rows the terminal needs at its width, since a narrow terminal wraps the header and the footer onto more rows.
- Each row keeps its line's level, so the full screen colours warnings and errors as it draws them, since it writes every row to one output.

## Character width

`layoutScreen` splits each line at its line breaks, and wraps each part to the width itself with `wrapLine` in `src/console-width.ts`, which measures each character's width, so a wide character never pushes a row past the edge.

A character is a grapheme, split by `Intl.Segmenter`, so an emoji joined from several code points or a letter with its accent is one character. Its width is 2 columns for East Asian wide and full-width characters and emoji, 0 for marks and control characters with no letter, and 1 for the rest.

An ambiguous-width character, such as U+2019, is 1 column, as Windows Terminal and the VS Code terminal draw it. A wide character that doesn't fit at a row's end starts the next row, as the terminal draws it.

## Drawing

Each question opens a drawing with `drawing()` on the `Terminal` in `src/model/menu.ts`. It shows its lines with the drawing's `draw(lines)` on each key, and ends it with `close()` once it is answered, so the menus never move the cursor themselves:

- **Line console.** `lineDrawing` holds the console's other lines from the start, and `draw` draws over the last drawing, up to its first row, then clears below. `close` releases the held lines.
- **Full-screen console.** `draw` puts the lines in the pane in place of the log lines. While a question shows, the footer shows no keys, since the question reads them. When drawings nest, the pane shows the newest one, and the one under it once it closes.

  A `close` leaves the question in the pane until the next one draws over it. The log lines and the keys come back with `showLog`, once the console's key reader takes the keys again.

`menuLines` and `textLines` already give their lines with no terminal, so the menus and the text question keep their code. The picker, the **Limits** menu, and the text question draw in the pane with no change to the code that asks.

## Screens in the pane

The **Limits** menu and the setup menus fill the pane's height in place of the menu's window, with the same top and bottom rows as the log pane when there are more rows. Esc goes back one menu.

The log lines keep arriving while a menu shows, and wait in the pane, so the full-screen console holds no output. [Held output](../limits-menu.md#held-output) stays for the line console.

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
| The layout needs room for the tallest menu, not only for the header and the footer | A menu can open at any key, and one cut at the pane's bottom would hide its selected row. A layout that changed when a menu opened would jump |
