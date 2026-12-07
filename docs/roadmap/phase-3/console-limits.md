# Console limits menu

Add the `l` key and the **Limits** menu, so a terminal user sets the turn count and spending limits for the session, during a run or between runs. Part of [phase 3](README.md).

## Tasks

1. **Held output.** Add `consoleOutput` in `src/console-output.ts`, which the logger's console lines and the status lines print through, and which `askMenu` holds while it asks, as [console.md](../../design/core/bridge-window/console.md#held-output) describes.

   Commit: `feat(core): hold console output while a menu asks`.
2. **Esc.** `askMenu` takes an optional back row, which Esc chooses, and its heading names Esc. Without one, Esc does nothing, so the picker doesn't change. Commit: `feat(core): go back from a menu with Esc`.
3. **Menu rows.** Add `openLimits`, with one row for each limit keyed by its name, which asks with the label of each row that [console.md](../../design/core/bridge-window/console.md#limits-menu) shows, with each value, `(set for this session)` on an override, and **Back**.

   `l` opens it through an `ask` that the console gets, as the picker does, and waits for the menu as `s` waits for the picker, so the key reader leaves the keys to it. Commit: `feat(core): list the limits in a console menu`.
4. **Text question.** Add `askText` beside `askMenu` in `src/model/menu.ts`, read with `readKeys` and held as a menu is, so it sees Esc, with a warning line above the question. Commit: `feat(core): ask for a line of text in the terminal`.
5. **Ask for a value.** Choosing a row asks for its value with `askText`, with the unit and the current value in the question, then shows the menu again on that row.

   Blank means no limit, and commas and a leading `$` are dropped, so a value can be typed as the menu shows it. Other text goes to the control layer as a number, so it is refused.

   A row with an override first asks **New value** or **Use config value**. A refused value shows the control layer's message, without the field's name, and asks again. Esc goes back to the menu. Commit: `feat(core): set a limit from the console menu`.

## Done when

Tests cover held lines, each row's label, a set value, a refused value, a blank value, Esc, and **Use config value**. In a running game, a turn count of 1 set from the menu stops the run after one turn, and the log lines that the run printed while the menu was open print once it closes.

## Record

- Held output: [console.md](../../design/core/bridge-window/console.md#held-output), with links from [logs.md](../../design/core/logs.md) and [picker.md](../../design/core/picker.md).
- `l` waiting for its menu, and the questions for a value: [console.md](../../design/core/bridge-window/console.md), and `askText` in [picker.md](../../design/core/picker.md).
