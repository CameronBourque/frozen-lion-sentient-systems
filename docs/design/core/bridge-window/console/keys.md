# Console keys

The console's status line and keys, and how a key press reaches the control layer. Part of the [console](README.md).

## Status line and keys

The console runs the same [control layer](../control/README.md), so it does what the window does. With the built-in agent and a setup applied, it shows a status line and the keys, and waits idle for `s`, as the [launch order](../launch.md#order) says:

```
Sentient Systems   claude-opus-5-5   running   turn 42   7 of 10 turns
Session spend: 41,200 tokens, $0.38 of $5.00

[x] Stop   [space] Pause   [l] Limits   [enter] Status   [q] Quit
```

The line console prints the status lines again when the model, the phase, or the key line changes, such as when a setup is checked or applied.

A new turn, a turn that ends, and a model call print nothing, since the log lines already name each turn. Enter prints them on demand.

A quit prints them once, for `stopping`, since the bridge exits before the run goes idle. The quit changes the session first, so those lines show the keys that still act.

They print below the log lines and aren't pinned to the bottom of the terminal. The [full-screen console](full-screen/README.md) draws the status in its [header](full-screen/layout.md#header) and the keys in its footer instead, on each change, so it offers no Enter.

A menu holds them, as [held output](limits-menu.md#held-output) says.

The two lines lay out the parts of the [status summary](../control/status-summary.md):

- The status line shows the agents, the phase, and the turn. It shows the turns played against the [turn count](../control/limits.md#session-count) only when a turn count is set.
- The spend line shows the tokens and the cost parts. Each part shows its session limit when one is set, and "(limit reached)" once the spend reaches it.

`readConsoleKeys` prints the status lines before its first read, since nothing else changes while the run waits. Before each read, it asks the [screen](README.md#screens) for the connection. It reads the keys in raw mode with `readKeys` in `src/model/menu.ts`, which the picker's menus read with too.

A table in `console.ts` holds each key with what a press does in a status. `runs` binds a key to a [command](../control/README.md#calls) by its name, with its label and input.

`opens` binds a key to an action that opens the console's own menu, such as **Limits**. A bound key acts while its [action](../control/actions.md) in the status's `actions` acts.

Only `s` waits for its command's `done`, so no key is read before the start asks the game for its turn. The key line lists the keys that act and have a label, and the key reader passes over any other key:

- `s` starts or resumes a [run](../control/runs.md) with the applied setup, for `start`,
- `x` stops the run and keeps the bridge open, for `stop`,
- Space [pauses](../../../agents/turn-loop/stopping.md#pause) a run that plays, and resumes a paused one, for `pause` and `resume`. It acts as the first of the two that acts, so its label reads **Pause**, or **Resume** while the run is paused,
- `e` walks the [picker](../../picker/README.md) from the applied setup, or the saved model with none, for `setup`. **Back** keeps the setup,
- `l` opens the **Limits** menu, and pauses the run while it is open, for `limits`,
- `h` shows [**Connection help**](mcp-screens.md#connection-help-screen) again. It is the console's own key, with no action, and acts only with MCP,
- Esc returns to the [**Main menu**](README.md#main-menu) with the `main-menu` command. The action acts only in `idle`, so Esc does nothing while a run plays or is paused,
- `q` stops the run and exits, for `quit`,
- Enter prints the status lines. It is the line console's own key, with no action, and the table marks it so the full screen leaves it out.

Tab, PgUp, PgDn, Home, and End aren't in the table. Tab switches the list in the full screen's [feed pane](full-screen/feed-pane.md), and the others scroll it. The pane takes them before the table does, so the line console has none of them.

In a `ready` session with the built-in agent and a setup applied, the key line in each phase is:

| Phase | Key line |
| --- | --- |
| `idle` | `[s] Start   [e] Setup   [l] Limits   [esc] Main menu   [enter] Status   [q] Quit` |
| `running` | `[x] Stop   [space] Pause   [l] Limits   [enter] Status   [q] Quit` |
| `paused` | `[x] Stop   [space] Resume   [l] Limits   [enter] Status   [q] Quit` |
| `stopping` | `[l] Limits   [enter] Status   [q] Quit` |

With no setup applied, `idle` offers no `[s] Start`. With MCP, the key line is `[h] Connection help   [esc] Main menu   [enter] Status   [q] Quit`.

While the bridge quits, no call acts, so the key line shows only `[enter] Status`. The full screen's footer shows the same keys less `[enter] Status`, so it shows none while the bridge quits.

`s`, `e`, and `l` wait for their call, so no key acts during the start's resync, and the picker or menu they ask reads the keys alone. Ctrl+C in either means what it means in the console. The other keys don't wait, so a stop in progress still takes `q` and Ctrl+C.

Ctrl+C keeps its meaning, through `interrupt`. One press stops the run and exits, and a press while a run stops exits at once with code 1.

Once the console reads keys, [raw mode](../../picker/terminal-menus.md#raw-mode) stays on and turns Ctrl+C into a key. The key table takes it, and the terminal passes it to `interrupt` while no reader listens. Before the first key is read, the bridge gets the signal, which calls `interrupt` too.

## Keys and focus

The focus passes from one key reader to the next, and only one reads at a time. `readKeys` in `src/model/menu.ts` reads until its reader returns a result, so the reader that waits has every key:

- **Screen.** Before each read, `readConsoleKeys` asks the **Main menu** with no connection, and the picker with the built-in agent and no setup, as the console's [screens](README.md#screens) say. Each reads the keys with its own `readKeys` until it is answered.
- **Console.** `readConsoleKeys` reads while no question asks. The full screen's [feed pane](full-screen/feed-pane.md) takes Tab, PgUp, PgDn, Home, and End first, and the key table takes the rest.
- **Question.** `s`, `e`, and `l` wait for their call, so the console stops reading while the call runs. Each menu and text question that the call asks reads the keys with its own `readKeys` until it is answered.
- **Back.** Once the call ends, the console reads again. Before each read, the full screen's pane goes back to the feed's lists.

## Decisions

| Decision | Reason |
| --- | --- |
| Enter is the line console's key alone, marked in the key table | The full screen draws the status on each change, so Enter would redraw what shows. A mark in the one table keeps both consoles' keys in one place, where a key list in each would drift |
| The status lines print again on each change except the spend | A run's spend changes on each model call, so printing them for it would bury the log lines. The next change shows the spend |
| The status lines print when the model, phase, or keys change, not on each new turn | A run that ends a turn each second printed a block of status lines for each turn, more lines than the log itself. The log lines already name each turn, and Enter shows the turns played and the spend |
| One key pauses and resumes, with the label of the action that acts | A pause and a resume never act at once, so one key covers both and the line stays short. The label names what the next press does, so the key line never offers a pause to a paused run |
| The keys are one table of key, label, and call | The key line and the key reader read the same rows, so the line never offers a key that does nothing, and a new key is one row |
| A key for a call acts by the status's `actions`, not by phases of its own | The control layer refuses a call by the same rule, so the key line, the key reader, and the window's buttons never disagree with the call. A phase list in the console could drift |
| The key reader asks the **Main menu** and the picker itself, before each read | Each question reads the keys alone, so the console needs no phase of its own to hide its keys, and no key line prints above the menu |
| A label is fixed for each action, not taken from the turn or the spend | The key line prints again only when the keys change, so a label that read the turn or the spend would go stale on the screen |
| The key reader stops while a key asks, and the question reads the keys itself | A reader that kept listening would act on the menu's keys. One reader for the session would need a focus to pass each key to, and a menu in the pane gets every key from its own reader |
| In the picker from `e`, **Back** keeps the setup, and Ctrl+C quits | A pick that changes nothing should leave the bridge as it was. Ctrl+C means the same in every menu of the console |
| Esc returns to the **Main menu** by the `main-menu` action | The window's **Main menu** button follows the same action, so neither front end leaves a run that plays. Esc goes back in every menu of the console, and the **Main menu** is where the console's screens start |
| A key names its command once, and the action it acts on is that name | A key that named its action and called its command apart could act on one and run the other. The labels and the reasons a key sends stay in the console, since the page draws its own |
| One key for each action, and one menu for every limit | The actions fit on one line of keys. The limits grow with the config file, so a menu lists them without a new key for each |
