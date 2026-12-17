# Console lines with curly quotes

A log line that holds a curly apostrophe and wraps comes out broken in the terminal: split across two rows, or with its start lost. The log file keeps the whole line.

This debt blocks no phase or step. The [full-screen console layout](../roadmap/phase-3/done/console-screens.md#full-screen-console-layout) step draws each line wrapped by `wrapLine` in `packages/core/bridge/src/console-width.ts`, so check the full screen first. The [console screen model](../roadmap/phase-3/done/console-screens.md#console-screen-model) step added `wrapLine`, with a test of a wrapped line with U+2019.

## Now

- `formatConsole` in `packages/core/bridge/src/log.ts` builds each console line from the record's time and `msg`, and `consoleOutput` in `packages/core/bridge/src/console-output.ts` passes it whole to `console.log`. The terminal wraps it.
- The models write the curly apostrophe, U+2019, in their reasons, in place of `'`, and the action lines print the reason.
- On 2026-12-09, in the desktop app's terminal panel on Windows, two wrapped lines with U+2019 broke. The `unit_action` line kept only its last words, and a `move_unit` line split across two rows.
- Short lines with U+2019, and long lines with only `'`, printed whole. The log file held both broken lines whole.
- That terminal panel's buffer is where the text broke, as `read_terminal` read it. Whether the screen showed it broken, and whether other terminals break it, isn't checked.

## Proposal

Check where the line breaks first, then fix it there:

- If only the desktop app's terminal panel breaks it, the bug is the panel's. Note it in the bridge's docs, and leave the bridge as it is.
- If Windows Terminal or the classic console breaks it too, the line console writes the curly quotes, U+2018 to U+201D, as their plain ASCII forms. The log file and the control API's events keep the model's text as it is.
- The full-screen console wraps each line itself, by the measured width of each character, so it needs no change of the text if its tests cover a line with U+2019 that wraps.

## Questions

- Does the screen show the line broken, or only the panel's buffer as `read_terminal` reads it?
- Do other wide or ambiguous-width characters break a line the same way, such as the narrow no-break space that `toLocaleTimeString` puts before "PM"? Every line has that one, and most print whole.

## Done when

A long line with U+2019 prints whole in the terminals the bridge supports, and a test covers a wrapped line with U+2019 in the full-screen console's layout.
