# Console limits menu

Add the `l` key and the **Limits** menu, so a terminal user sets the turn count and spending limits for the session, during a run or between runs. The run pauses while the menu is open, so it spends nothing and its turn timer waits. Part of [phase 3](README.md).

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
6. **Turn clock.** Time each turn with one clock in place of the time limit's `setTimeout` in `runInTime` and the retry deadline in `model-client-runner.ts`, so the next task can stop it in one place. Commit: `refactor(core): time each turn with one turn clock`.
7. **Paused clock.** Add the run's pause, which the control layer holds and each turn reads, and stop the turn clock while the run is paused, so a pause never forces an end turn. Commit: `feat(core): stop the turn clock while a run is paused`.
8. **Held steps.** The agent loop waits on the pause before a turn starts, before each model call, and before each tool call. A model call in progress finishes, and its spend counts.

   A stop ends the wait. In the Agent SDK runner, the `PreToolUse` hook waits, with a hook timeout long enough for a pause. Commit: `feat(core): hold a run's steps while it is paused`.
9. **Pause calls.** Add `pause()` and `resume()` to the control layer, and a `paused` phase to the status, which the status line shows. A stop works while paused. Commit: `feat(core): pause and resume a run from the control layer`.
10. **Pause key.** Space pauses a run that plays and resumes a paused one. The key line shows `[space] Pause` or `[space] Resume`, from the status, so a key's label can depend on the phase. Commit: `feat(core): pause and resume a run with Space`.
11. **Pause for the menu.** `l` pauses the run while the menu is open and resumes it when the menu closes, on **Back**, Esc, or after an error.

    It resumes only a run it paused, so a run paused with Space stays paused. The status lines print again when the menu closes, so the console shows it is back. Commit: `feat(core): pause the run while the limits menu is open`.
12. **Fewer status lines.** `showStatus` prints the status lines only when the phase changes, not on each new turn or turn count, since the log lines already name each turn. The menu's close still prints them with `show`.

    Enter prints them on demand, with `[enter] Status` on the key line. Commit: `feat(core): print the console status lines only when the phase changes`.
13. **Raw mode.** Keep the terminal in raw mode while the console reads keys, since turning it off and on around each key stopped the Windows console reading keys. Commit: `fix(core): keep the terminal in raw mode while the console reads keys`.
14. **Exit before idle.** A stop reads what follows it, idle or the exit, so a quit, also one during a stop, exits before the run goes idle and prints no idle status lines. Commit: `fix(core): exit a quit before the run goes idle`.

## Done when

Tests cover held lines, each row's label, a set value, a refused value, a blank value, Esc, **Use config value**, a step held while paused, a stop while paused, and a turn clock that waits while paused.

In a running game, with a model:

- opening the menu during a turn holds the agent at its next step, and no model call starts,
- Esc in the menu goes back to the status line,
- a turn count of 1 set from the menu stops the run after one turn once the menu closes,
- a turn paused longer than `turnMinutes` isn't forced to end,
- a run with a turn count prints the status lines when it starts and stops, not on each turn, and Enter prints them.

## Record

- Held output: [console.md](../../design/core/bridge-window/console.md#held-output), with links from [logs.md](../../design/core/logs.md) and [picker.md](../../design/core/picker.md).
- `l` waiting for its menu, and the questions for a value: [console.md](../../design/core/bridge-window/console.md), and `askText` in [picker.md](../../design/core/picker.md).
- The pause, its held steps, and the turn clock: [stopping.md](../../design/agents/turn-loop/stopping.md). `pause()`, `resume()`, and the `paused` phase: [control.md](../../design/core/bridge-window/control.md) and [runs.md](../../design/core/bridge-window/runs.md). The pause while the menu is open, and when the status lines print: [console.md](../../design/core/bridge-window/console.md).
