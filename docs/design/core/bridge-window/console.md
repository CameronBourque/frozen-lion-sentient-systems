# Console

How the console drives the same control layer as the window: its status line, its keys, its **Limits** menu, and the lines it holds while a menu asks. Part of the [bridge window](README.md).

## Status line and keys

The console runs the same [control layer](control/README.md), so it does what the window does. When the bridge starts in a terminal, it runs the picker, then shows a status line and the keys, and waits idle for `s`, as the [launch order](launch.md#order) says:

```
Sentient Systems   claude-opus-5-5   running   turn 42   7 of 10 turns
Session spend: 41,200 tokens, $0.38 of $5.00

[x] Stop   [space] Pause   [l] Limits   [enter] Status   [q] Quit
```

`showStatus` in `src/control/console/console.ts` prints the status lines again when the model, the phase, or the key line changes, such as when a setup is checked or applied.

A new turn, a turn that ends, and a model call print nothing, since the log lines already name each turn. Enter prints them on demand.

A quit prints them once, for `stopping`, since the bridge exits before the run goes idle. The quit changes the session first, so those lines show the keys that still act.

They print below the log lines and aren't pinned to the bottom of the terminal. The [full-screen console](full-screen-console.md) draws them in its header and footer instead, and Enter draws its screen again.

A menu holds them, as [held output](#held-output) says.

The two lines lay out the parts of the [status summary](control/status-summary.md):

- The status line shows the agents, the phase, and the turn. It shows the turns played against the [turn count](control/limits.md#session-count) only when a turn count is set.
- The spend line shows the tokens and the cost parts. Each part shows its session limit when one is set, and "(limit reached)" once the spend reaches it.

Once the setup at launch is applied, `readConsoleKeys` prints the status lines, since nothing else changes while the run waits. It then reads the keys in raw mode with `readKeys` in `src/model/menu.ts`, which the picker's menus read with too.

A table in `console.ts` holds each key with what a press does in a status. A key for a control call acts while its [action](control/actions.md) in the status's `actions` acts. The key line lists the keys that act and have a label, and the key reader passes over any other key:

- `s` starts or resumes a [run](control/runs.md) with the applied setup, for `start`,
- `x` stops the run and keeps the bridge open, for `stop`,
- Space [pauses](../../agents/turn-loop/stopping.md#pause) a run that plays, and resumes a paused one, for `pause` and `resume`. It acts as the first of the two that acts, so its label reads **Pause**, or **Resume** while the run is paused,
- `e` walks the [picker](../picker/README.md) from the applied setup, or the saved model with none, for `setup`. **Back** keeps the setup,
- `l` opens the **Limits** menu, and pauses the run while it is open, for `limits`,
- `q` stops the run and exits, for `quit`,
- Enter prints the status lines. It is the console's own key, with no action.

The key reader starts only once the setup at launch is applied, so the picker reads the keys alone. In a `ready` session with a setup applied, the key line in each phase is:

| Phase | Key line |
| --- | --- |
| `idle` | `[s] Start   [e] Setup   [l] Limits   [enter] Status   [q] Quit` |
| `running` | `[x] Stop   [space] Pause   [l] Limits   [enter] Status   [q] Quit` |
| `paused` | `[x] Stop   [space] Resume   [l] Limits   [enter] Status   [q] Quit` |
| `stopping` | `[l] Limits   [enter] Status   [q] Quit` |

With no setup applied, `idle` offers no `[s] Start`. While the bridge quits, no call acts, so the key line shows only `[enter] Status`.

`s`, `e`, and `l` wait for their call, so no key acts during the start's resync, and the picker or menu they ask reads the keys alone. Ctrl+C in either means what it means in the console. The other keys don't wait, so a stop in progress still takes `q` and Ctrl+C.

Ctrl+C keeps its meaning, through `interrupt`. One press stops the run and exits, and a press while a run stops exits at once with code 1.

Once the console reads keys, [raw mode](../picker/terminal-menus.md#raw-mode) stays on and turns Ctrl+C into a key. The key table takes it, and the terminal passes it to `interrupt` while no reader listens. Before the first key is read, the bridge gets the signal, which calls `interrupt` too.

## Limits menu

`openLimits` in `src/control/console/limits-menu.ts` asks an `askMenu` with one row for each [limit row](control/limits.md#limit-rows) that applies to the applied model, with its value, and **Back**, which Esc chooses. It reads the values from `status()`. The menu scrolls, so **Back** is below the first five rows:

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

After the value, the menu asks **This session only**, **Save to the config file**, or **Back**, and passes the choice to `setLimits` as `save`, as [bridge-window/control/limits.md](control/limits.md#save) says. Then the menu shows again on that row, with the new value.

Esc or **Back** goes back to the status line, and the status lines print again below the menu.

`showLimits` in `console.ts` [pauses](../../agents/turn-loop/stopping.md#pause) a run that plays while the menu is open, so the run spends nothing while its limits change. It resumes the run when the menu closes, also after an error.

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

`consoleOutput` in `src/console-output.ts` prints every console line that isn't a menu's own drawing: the logger's lines, which come from the [pane](full-screen-console.md#screen), and the status lines. The line console's [drawing](full-screen-console.md#drawing) holds it while a menu asks, and the lines it holds print in order once the menu closes.

- **What it holds.** Only the console. The logger still writes each record to the log file and to its record listeners as it happens, so the file and the bridge window see no wait.
- **Streams.** Each line keeps its console call, so held errors and warnings still go to stderr.
- **Holds.** Each hold returns its own release, and the lines print once every hold is released. The **Limits** menu asks one question after another, so lines held during one print before the next.

## Decisions

| Decision | Reason |
| --- | --- |
| The status lines print again on each change except the spend | A run's spend changes on each model call, so printing them for it would bury the log lines. The next change shows the spend |
| One console output holds every console line while a menu asks, rather than the menu drawing again after each line | A paused run still logs while a menu is open. A menu drawn again after each log line would jump, and tie the logger to the menu. A held line waits only while the menu is open |
| The **Limits** menu pauses a run that plays, and resumes only a run it paused | A turn can spend many tokens while someone types a lower limit. The pause holds the run at its next step, so the new limits apply before it spends more. A run paused with Space stays paused |
| In the picker from `e`, **Back** keeps the setup, and Ctrl+C quits | A pick that changes nothing should leave the bridge as it was. Ctrl+C means the same in every menu of the console |
| One key pauses and resumes, with the label of the action that acts | A pause and a resume never act at once, so one key covers both and the line stays short. The label names what the next press does, so the key line never offers a pause to a paused run |
| The status lines print when the model, phase, or keys change, not on each new turn | A run that ends a turn each second printed a block of status lines for each turn, more lines than the log itself. The log lines already name each turn, and Enter shows the turns played and the spend |
| The keys are one table of key, label, and call | The key line and the key reader read the same rows, so the line never offers a key that does nothing, and a new key is one row |
| A key for a call acts by the status's `actions`, not by phases of its own | The control layer refuses a call by the same rule, so the key line, the key reader, and the window's buttons never disagree with the call. A phase list in the console could drift |
| The key reader and the status lines start once the setup at launch is applied | The picker reads the keys alone, so the console needs no phase of its own to hide its keys, and no key line prints above the picker |
| A label is fixed for each action, not taken from the turn or the spend | The key line prints again only when the keys change, so a label that read the turn or the spend would go stale on the screen |
| The key reader stops while a key asks | The picker and the **Limits** menu read the same keys. A reader that kept listening would act on the keys meant for them |
| The **Limits** menu asks whether to save after the value, not before | The user decides to keep a value once they have typed it. The choice holds while a refused value is asked again, so a typo costs no second question |
| The **Limits** menu's rows are a record keyed by limit name, shared with the window | A new limit in [bridge-window/control/limits.md](control/limits.md) fails the type check until it has a row, so neither front end leaves one out. The [limit rows](control/limits.md#limit-rows) give both the same labels, values, and typed values |
| A typed value goes to the control layer as a number, and the console checks nothing itself | The config file's checks are the only rules for a limit, so the console and the window refuse the same values with the same message |
| One key for each action, and one menu for every limit | The actions fit on one line of keys. The limits grow with the config file, so a menu lists them without a new key for each |
