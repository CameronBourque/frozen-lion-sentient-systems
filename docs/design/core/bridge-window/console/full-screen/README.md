# Full-screen console

How the full-screen console fills the terminal: a header at the top, a pane of log lines or a menu, and a footer of keys at the bottom. Part of the [console](../README.md).

| File | Covers |
| --- | --- |
| [layout.md](layout.md) | The rows laid out from the screen and the terminal's size, each character's width, the drawings and the screens in the pane, and the header |
| [log-pane.md](log-pane.md) | The pane's view of the log lines, the scroll keys, the rows that count the lines out of sight, and the labels of the scroll keys |
| [terminal.md](terminal.md) | The alternate screen, each draw, and how the console gives the terminal back on each exit |

## Screen

`statusScreen` in `src/control/console/console.ts` gives both renderers the status's part of the screen: the [status summary](../../control/status-summary.md) and a label for each key that acts. Each renderer lays out its header from the summary.

`lineHeader` writes the line console's status line and spend line, which it prints as [keys.md](../keys.md#status-line-and-keys) shows, with the keys on one line.

The full-screen console draws the screen from top to bottom:

- the [header](layout.md#header), the status summary on one row, and a row for each link that is down,
- the pane, which fills the rows between the header and the footer,
- the footer, the keys that act in the phase, from the status's `actions`, with no Enter, which only the line console offers.
