# Full-screen layout

How the full-screen console lays out its rows, measures each character, and puts the header, a question's drawing, or a screen on them. Part of the [full-screen console](README.md).

## Rows

`layoutScreen` in `src/control/console/layout.ts` lays out the rows from the screen and the terminal's size, so the tests check the rows with no terminal:

- It gives exactly one row for each of the terminal's rows, so each draw covers the whole screen.
- The pane shows the [feed pane](feed-pane.md)'s tab row at its top, then the shown list's lines from its bottom, with blank rows above when there are too few. A question's drawing renders at the pane's height instead, from the pane's top, and is cut at its bottom when its lines wrap onto more rows.
- The footer packs the keys into rows and breaks only between keys, so a narrow terminal gives it more rows and hides no key. A key wider than a row wraps on its own.
- When the pane has fewer rows than the line console gives a menu, `MENU_ROWS` in `src/model/menu.ts`, the rows show a warning that asks for a larger terminal in place of the layout. It names the rows the terminal needs at its width, since a narrow terminal wraps the footer onto more rows.
- The size check counts three rows for the [header](#header), the fewest that can show the links that are down. So a link that goes down never brings up the warning. While a link answers, the pane gets its row.
- Each row keeps its line's level, so the full screen colours warnings and errors as it draws them, since it writes every row to one output.

## Character width

`layoutScreen` splits each line at its line breaks, and wraps each part to the width itself with `src/console-width.ts`, which measures each character's width, so a wide character never pushes a row past the edge.

The same file cuts a line to one row, with an ellipsis in its last column, for the header's rows.

A character is a grapheme, split by `Intl.Segmenter`, so an emoji joined from several code points or a letter with its accent is one character. Its width is 2 columns for East Asian wide and full-width characters and emoji, 0 for marks and control characters with no letter, and 1 for the rest.

An ambiguous-width character, such as U+2019, is 1 column, as Windows Terminal and the VS Code terminal draw it. A wide character that doesn't fit at a row's end starts the next row, as the terminal draws it.

## Drawing

Each question opens a drawing with `drawing()` on the `Terminal` in `src/model/menu.ts`. It shows itself with the drawing's `draw(render)` on each key, and ends it with `close()` once it is answered, so the menus never move the cursor themselves.

A `Render` gives the question's lines for the rows the drawing has, so a [menu's window](../../../picker/terminal-menus.md#menus-and-questions) fits them. The drawing calls it on each draw:

- **Line console.** The drawing holds the console's other lines from the start, and `draw` renders in `MENU_ROWS` and draws over the last drawing, up to its first row, then clears below. `close` releases the held lines.
- **Full-screen console.** `draw` keeps the render, and the pane shows it in place of the log lines, at the pane's height on each draw of the screen. The footer shows no keys while a question reads them. When drawings nest, the pane shows the newest one, and the one under it once it closes.

  A `close` leaves the question in the pane until the next one draws over it. The log lines and the keys come back once the console's key reader takes the keys again.

The menus and the text question give their lines with no terminal, so the picker, the **Limits** menu, and the text question draw in the pane with no change to the code that asks.

## Screens in the pane

Each menu fills the pane, since the pane renders it at its height, so the **Limits** menu and the setup menus show every row that fits. A long menu's more markers count the rows out of sight, as the log pane's count rows count lines.

Esc goes back one menu, in the setup menus as the [picker](../../../picker/menus.md) says. Esc in the **Limits** menu chooses its **Back** row, and the log lines show again once the console's key reader takes the keys.

The log lines keep arriving while a menu shows, and wait in the pane, so the full-screen console holds no output. [Held output](../limits-menu.md#held-output) stays for the line console.

## Header

`src/control/console/header.ts` lays out the header from the [status summary](../../control/status-summary.md) and the width, so the tests check it with no terminal. The header redraws on each status change, the spend too, since a redraw of its rows costs nothing on screen.

```
Sentient Systems   claude-opus-5-5   running   turn 42   5/8 turns   41,200/2,000,000 tokens   $0.38/$5.00
```

- **Row.** One row with the title, the model, the phase, the turn, and each session limit that shows, as the summary gives them. The turn shows once a turn signal names one.

  A limit shows what the session played over the limit, or the played amount alone when no limit is set. A reached limit adds "reached", such as `8/8 turns reached`.
- **Narrow.** When the row is too wide, it drops one part at a time until it fits: the title, then the limits not reached from the right, then the turn, then the model. The phase and a reached limit stay, and the row is cut at the edge when they alone are too wide.
- **Links.** Under the row, a row in the warning colour for each [link](../../control/status-summary.md) that is down, the game first, with the window's [link line](../../page/header.md#link-line) text. Each is cut to one row.

  The header takes three rows at most, and more when the terminal has rows that a menu doesn't need. When more agents wait than fit, the last row counts the rest, such as "2 more agents wait to call the model again".
- **MCP.** The row shows the title and the turn, as the window's [MCP header](../../page/header.md#mcp-header) does, and the link rows still show.

The line console keeps its status line and spend line. The full screen prints them when it leaves, onto the normal screen. It offers no Enter, since the header shows each change.

## Decisions

| Decision | Reason |
| --- | --- |
| Character widths come from a short table of East Asian wide ranges and the emoji properties, with no width package | No regular expression property gives the East Asian width, and the wide ranges outside the emoji are fixed blocks. A package is more than a few tested lines need |
| The footer breaks between keys, and keeps them all | A label split across rows reads as two keys. A key left off would act with nothing to show it |
| Rows keep their level, and colour comes after the layout | The wrap measures text, so an escape code in a row would count as columns. The full screen can't send warnings to stderr, which would draw over the alternate screen, so the colour is what sets them apart |
| Menus draw through a drawing the `Terminal` opens, not by moving the cursor | A menu that moves the cursor up breaks the alternate screen. The drawing lets the line console keep its drawing and the full screen put the menu in the pane, with no change to the code that asks |
| The full screen brings the log lines back when the console reads its keys again, not when a question closes | Only the key reader knows that a menu is done. A question's `close` comes before the next question of the same menu, so the log lines would flash between them |
| A drawing has a start and a `close`, and the line console's hold is part of it | The line console holds its other lines only while a question shows, and the full screen brings the log lines back when it ends. Both need the question's start and end, so the `Terminal` has no `hold` of its own |
| The header is one row that drops parts, not lines that wrap | A wrapped header moves the pane each time the spend grows a digit. Parts that drop keep the header one row, and the phase stays, since it says what the keys do |
| The title drops first, and a reached limit never drops | The title says nothing about the run. A reached limit is why the run stopped, so it stays with the phase |
| Each link takes one row, cut at the edge, and the size check counts two of them | A model's error can be long. A link that wrapped, or that the size check didn't count, would hide the pane behind the warning in the middle of a run |
| The agents that wait share the rows a menu doesn't need, and the last row counts the ones left out | A provider that is down makes every agent wait at once. A size check that counted them all would ask for a taller terminal in most games, and a row that said nothing of the rest would hide them |
| The layout needs room for `MENU_ROWS`, not only for the header and the footer | A menu can open at any key, and its window needs rows between its heading and its more markers. The line console's rows are enough for each menu to scroll, and a layout that changed when a menu opened would jump |
| A menu fills the pane, not the line console's window | The pane has the rows, so a menu that fills it scrolls less. A window of 5 rows in a tall pane would leave most of the screen blank |
