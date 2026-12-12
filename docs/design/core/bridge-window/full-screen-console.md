# Full-screen console

How the console fills the terminal: the log lines in a pane that scrolls, the key line at the bottom, a status bar at the top, and menus drawn over the log pane. Part of the [bridge window](README.md). The line console in [console.md](console.md) stays as its fallback.

## Layout

The full-screen console draws the whole terminal on each change, from top to bottom:

- the status bar, one row with the phase, the model, the turn, the turns played against the turn count, and the session's spend against its limits,
- the log pane, which fills the rows between the bars with the newest log lines,
- the key line, one row with the keys that act in the phase, as [console.md](console.md#status-line-and-keys) lists them.

A pure function lays out the rows from the lines, the status, and the terminal's size, so the tests check the rows with no terminal. The bridge wraps each log line to the width itself, and measures each character's width, so a wide character never pushes a row past the edge.

## Terminal

The console enters the terminal's alternate screen and hides the cursor, as a full-screen program such as `vim` does. It redraws on the output's `resize` event, so the layout follows the terminal's size.

The console leaves the alternate screen and turns raw mode off on each exit: a quit, Ctrl+C, an exit at once, and an uncaught error. On an error, it leaves the screen before it prints the error, so the error shows in the terminal.

After it leaves, it prints the last status lines and the log file's path, since the alternate screen took the log lines with it.

## Fallback

The bridge uses the line console in place of the full screen when it has no terminal to draw on:

- with `--end-turn-only` and no terminal, such as piped output, or with `--mcp`, as `frontEnd` decides today,
- with `--plain`, for a terminal that draws the full screen badly or a person who wants the terminal's own scrollback,
- when the terminal is smaller than the menus need at the start.

A terminal that shrinks below that size during a run shows a line that asks for a larger terminal, in place of the layout, and draws the layout again once it is large enough. The console keeps one mode for the whole session.

## Log pane

The log pane keeps the newest log lines in memory, up to a cap. The [log file](../bridge/logs.md) keeps every line, so the pane drops the oldest ones.

PgUp and PgDn scroll it a page, and Home and End go to the oldest and newest lines it keeps. While it is scrolled up, new lines don't move it, and a row at its bottom counts the lines below. End goes back to following the newest line.

## Keys and focus

One key reader runs for the whole session, and passes each key to whatever has the focus: a menu while one asks, the log pane for the scroll keys, and the key table for the rest. The focus replaces the line console's rule that the reader stops while a key asks.

## Menus

The picker, the **Limits** menu, and the text question draw as a box over the log pane, through the same `Ask` and `AskText` that the line console passes in. The code that asks doesn't change.

The log pane keeps drawing under the box, so the full-screen console holds no output. [Held output](console.md#held-output) stays for the line console.

## Status bar

The status bar redraws on each status change, the spend too, since a redraw of one row costs nothing on screen. It replaces the line console's status lines, so the full-screen console has no Enter key to print them.

When the terminal is too narrow for every part, the bar drops parts from the right, and the spend and the phase stay.

## Decisions

| Decision | Reason |
| --- | --- |
| The bridge draws the screen itself with ANSI escape codes, with no TUI library | Ink renders with React, which the CommonJS executable bundle would carry for one screen. blessed is unmaintained. The layout is one pure function, small to write and test |
| The alternate screen, redrawn whole, not a scroll region in the normal screen | A scroll region keeps the terminal's scrollback, but each terminal moves lines into it differently and many reset the region on resize. A full redraw looks the same in each terminal that runs `vim` |
| PgUp, PgDn, Home, and End scroll, and the mouse wheel doesn't | The wheel needs mouse reporting, which turns off the terminal's own text selection in most terminals, so nobody could copy a log line |
| The line console stays as the fallback | A run with no terminal, such as a script or a piped output, has no screen to draw on. `--plain` keeps a way out for a terminal that draws the full screen badly |
| A terminal that shrinks keeps the full-screen mode | Switching modes mid-run would move the log lines from the pane into the normal screen, or lose them. A line that asks for a larger terminal is enough until it grows |
