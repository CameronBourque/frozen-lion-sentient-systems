# Full-screen terminal

How the full-screen console takes over the terminal, draws on it, and gives it back on each exit. Part of the [full-screen console](README.md).

## Terminal

The console enters the terminal's alternate screen and hides the cursor, as a full-screen program such as `vim` does. It redraws on the output's `resize` event, so the layout follows the terminal's size, and the warning gives way to the layout once the terminal is large enough.

Each draw writes every row at its own position, and clears the row first, so a shorter row leaves nothing of the last draw. No row ends in a line break, which would scroll the screen at its bottom row.

The console leaves the alternate screen, shows the cursor, and turns raw mode off on each exit: a quit, Ctrl+C, an exit at once, and an uncaught error. It writes them in the `exit` handler with `fs.writeSync` to the output's file descriptor, since an `exit` handler runs no later write.

On an uncaught error, a handler for `uncaughtException` leaves the screen, then prints the error and exits with code 1. Node prints an uncaught error before the `exit` event, so without the handler the error would print on the alternate screen and leave with it.

After it leaves, it prints the line console's status line and spend line, and the log file's path, since the alternate screen took the log lines with it. They print once, after an uncaught error too, whose handler leaves the screen before the `exit` handler prints them.

## Decisions

| Decision | Reason |
| --- | --- |
| The alternate screen, redrawn whole, not a scroll region in the normal screen | A scroll region keeps the terminal's scrollback, but each terminal moves lines into it differently and many reset the region on resize. A full redraw looks the same in each terminal that runs `vim` |
| The exit handler leaves the screen with `fs.writeSync` | Writes to a terminal are asynchronous on Windows, and an `exit` handler runs no later write, so a `process.stdout.write` there could leave the terminal on the alternate screen |
| An uncaught error leaves the screen before it prints | Node prints an uncaught error before the `exit` event, so the error would print on the alternate screen and leave with it |
