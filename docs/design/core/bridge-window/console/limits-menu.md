# Console limits menu

The console's **Limits** menu, and the lines the line console holds while a menu asks. Part of the [console](README.md).

## Limits menu

`openLimits` in `src/control/console/limits-menu.ts` asks an `askMenu` with one row for each [limit row](../control/limits.md#limit-rows) that applies to the applied model, with its value, and **Back**, which Esc chooses. It reads the values from `status()`. The menu scrolls, so **Back** is below the first five rows:

```
Limits (arrow keys, then Enter, or Esc to go back)

> Turns per session     7 of 10 (set for this session)
  Tokens per turn       no limit
  Tokens per session    41,200 of 2,000,000
  Cost per turn         no limit
  Cost per session      $0.38 of $5.00
  ↓ more
```

The console passes the menu in as `ask`, and the text question as `askText`, as the picker gets `ask`, so the tests answer them with fakes. Ctrl+C in any of its questions stops the run and exits, as it does anywhere in the console.

A session limit's row shows the session's count against the limit. Choosing a row asks for its value with `askText`, with the unit and the current value, such as "US dollars to spend from now, blank for no limit. Now $0.38 of $5.00".

A session limit's question says "from now", since the value counts from when it is set.

After the value, the menu asks **This session only**, **Save to the config file**, or **Back**, and passes the choice to `setLimits` as `save`, as [bridge-window/control/limits.md](../control/limits.md#save) says. Then the menu shows again on that row, with the new value.

Esc or **Back** goes back to the status line, and the status lines print again below the menu.

`showLimits` in `console.ts` [pauses](../../../agents/turn-loop/stopping.md#pause) a run that plays while the menu is open, so the run spends nothing while its limits change. It resumes the run when the menu closes, also after an error.

- **A run paused before.** It resumes only a run it paused, so a run paused with Space stays paused, and a run that stopped while the menu was open stays stopped.
- **Ctrl+C.** It quits with the run still paused, so the stop starts no step first.
- **The status lines.** A resume prints them through its status change. Otherwise the console calls `show` on the view that `showStatus` returns, which prints them with no change.

- **Typed values.** Blank sets no limit. Commas and a leading `$` are dropped, so a value can be typed as the menu shows it. Other text goes to `setLimits` as a number, so text that isn't one is refused.
- **Refused values.** The question asks again, with the limit's rule from `refusalText` above it, such as "Leave it blank for no limit, or write a whole number above 0." Esc goes back to the menu.

  The menu keeps the save choice while it asks again, so it asks that once.
- **Overrides.** A row with an override first asks **New value**, **Use config value**, or **Back**. **Use config value** calls `useConfigValue`.

## Held output

A menu draws over its last drawing, so a line printed while it asks would break the next drawing. A paused run still prints while the **Limits** menu is open. The model call in progress finishes and logs, and the game's events and a stop log too.

Its log lines and status lines would print over the menu.

`consoleOutput` in `src/console-output.ts` prints every console line that isn't a menu's own drawing: the logger's lines, which come from the [pane](README.md#screen), and the status lines. The line console's [drawing](full-screen/layout.md#drawing) holds it while a menu asks, and the lines it holds print in order once the menu closes.

The full screen holds nothing, since its log lines wait in the pane under the menu, as [screens in the pane](full-screen/layout.md#screens-in-the-pane) says.

- **What it holds.** Only the console. The logger still writes each record to the log file and to its record listeners as it happens, so the file and the bridge window see no wait.
- **Streams.** Each line keeps its console call, so held errors and warnings still go to stderr.
- **Holds.** Each hold returns its own release, and the lines print once every hold is released. The **Limits** menu asks one question after another, so lines held during one print before the next.

## Decisions

| Decision | Reason |
| --- | --- |
| One console output holds every console line while a menu asks, rather than the menu drawing again after each line | A paused run still logs while a menu is open. A menu drawn again after each log line would jump, and tie the logger to the menu. A held line waits only while the menu is open |
| The **Limits** menu pauses a run that plays, and resumes only a run it paused | A turn can spend many tokens while someone types a lower limit. The pause holds the run at its next step, so the new limits apply before it spends more. A run paused with Space stays paused |
| The **Limits** menu asks whether to save after the value, not before | The user decides to keep a value once they have typed it. The choice holds while a refused value is asked again, so a typo costs no second question |
| The **Limits** menu's rows are a record keyed by limit name, shared with the window | A new limit in [bridge-window/control/limits.md](../control/limits.md) fails the type check until it has a row, so neither front end leaves one out. The [limit rows](../control/limits.md#limit-rows) give both the same labels, values, and typed values |
| A typed value goes to the control layer as a number, and the console checks nothing itself | The config file's checks are the only rules for a limit, so the console and the window refuse the same values with the same message |
