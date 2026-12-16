# Phase 3: console steps

The finished steps of [phase 3](../README.md) that build the console's status lines, keys, menus, and screens. The step table's `#` column sets their order.

## Console keys

Pull request: feat(core): start and stop runs with keys in the console.

It gave the console status lines and the `s`, `x`, and `q` keys, so a terminal user starts, stops, and resumes runs in one bridge. Ctrl+C quits, and a press while a run stops exits at once.

Without a terminal, or with `--turns` or `--mcp`, the console reads no keys and the bridge still exits when the run stops.

- The status lines, the keys, Ctrl+C, and when the console reads keys are in [design/core/bridge-window/console/keys.md](../../../design/core/bridge-window/console/keys.md#status-line-and-keys).
- `quit()`, `exit`, and `exitAfterStop` are in [design/core/bridge-window/control/README.md](../../../design/core/bridge-window/control/README.md).
- A stop that keeps the bridge open, and the resume with `s`, are in [design/agents/turn-loop/stopping.md](../../../design/agents/turn-loop/stopping.md).
- On 2026-12-07, with `--end-turn-only` in a running game, `x` stopped the run with the bridge open, the game waited on the next turn, and `s` played that turn.
- In the same check, `q` and one Ctrl+C each stopped the run and exited. `--turns 1`, and `--turns 1` with a piped input, exited after one turn.

## Console limits menu

Pull request: feat(core): add the console limits menu.

It added the `l` key and the **Limits** menu, which sets the turn count and the spending limits for the session from the console, with **Use config value** for an override.

While the menu asks, the console holds its other lines, and the run pauses, so it spends nothing and its turn clock stands still.

The run's pause also came with the Space key, which pauses and resumes a run. The status lines now print only when the phase changes, and Enter prints them on demand.

- Held output, the **Limits** menu, the keys, and when the status lines print are in [design/core/bridge-window/console/](../../../design/core/bridge-window/console/README.md). The Back row, Esc, `askText`, and raw mode are in [design/core/picker/terminal-menus.md](../../../design/core/picker/terminal-menus.md).
- The pause, its held steps, and the turn clock are in [design/agents/turn-loop/stopping.md](../../../design/agents/turn-loop/stopping.md#pause). `pause()`, `resume()`, the `paused` phase, and what follows a stop are in [design/core/bridge-window/control/README.md](../../../design/core/bridge-window/control/README.md#calls).
- On 2026-12-07, in a running game with `gpt-6.2-sol`, opening the menu during a turn let the model call in progress finish and held the next step until the menu closed. Esc went back to the status lines. A turn count of 1 set from the menu stopped the run after that turn.
- In the same session, with `turnMinutes: 1`, a turn paused for 1 minute 44 seconds resumed and ended with the agent's own `end_turn`, with no `turn_forced`.
- A first live check found that the console stopped reading keys after a few presses on Windows, Ctrl+C included. A probe showed that turning raw mode off and on around each key caused it.

  The fix keeps raw mode on for the session. After the fix, `x`, `q`, and Ctrl+C each stopped runs after menus and pauses.

## Console key line

Pull request: feat(core): show only the keys that act in the run's phase.

It gave each key in the console's key table the phases it acts in. The key line offers a key only in those phases, and the key reader passes over its press in the others. During `setup` the picker reads the keys, so the status lines show no key line and only Ctrl+C acts.

- The keys' phases and the key line in each phase are in [design/core/bridge-window/console/keys.md](../../../design/core/bridge-window/console/keys.md#status-line-and-keys).
- On 2026-12-07, in a running game with `gpt-6.2-sol`, the key line showed `[x] Stop` and **Pause** while the run played, **Resume** while paused, only `l`, Enter, and `q` while it stopped, and `[s] Start` when idle. `x`, `s` again, the **Limits** menu on a paused run, and `q` each acted as before.
- That check found the `setup` key line printed above the picker, where the console reads no key, so the step took the keys out of `setup`. The tests cover it.

## Console screen model

Pull request: refactor(core): print the console from one screen model.

It made the line console ready for the full screen with no change on screen. Each menu and text question draws through a drawing that the `Terminal` opens and closes, and the line console's drawing holds the other lines while it shows.

The bridge measures each character's width by its grapheme, and wraps lines as the terminal does. The logger writes to a pane that keeps the newest 1000 log lines, and the line console prints them from it.

- The screen, the pane, the drawing, and the character width are in [design/core/bridge-window/console/](../../../design/core/bridge-window/console/README.md#screen).
- Menus that draw through a drawing, rows counted by width, and Backspace by grapheme are in [design/core/picker/terminal-menus.md](../../../design/core/picker/terminal-menus.md#menus-and-questions). Held output from the pane is in [design/core/bridge-window/console/limits-menu.md](../../../design/core/bridge-window/console/limits-menu.md#held-output).
- On 2026-12-15, in a running game with `gpt-6.2-sol` in Subscription token mode, the console printed the log lines, the status lines, the setup menus, and the **Limits** menus as before the step. Lines held during the **Limits** menu printed once it closed.
- In the same check, `s`, Space, `x`, and a turn count of 1 started, paused, resumed, and stopped runs as before.

## Full-screen console layout

Pull request: feat(core): draw the console on the full screen.

It drew the console on the terminal's alternate screen, with the status in a header, the log lines or a menu in a pane, and the keys in a footer, redrawn on each line, status change, and resize. A closed menu question stays in the pane until the next one draws, so no log lines show between them.

The bridge uses the line console with `--plain`, with no terminal or `--mcp`, and in a terminal too small for a menu at the start. A terminal that shrinks during a run shows a line that asks for more rows.

- The layout, the drawing, and the terminal handling are in [design/core/bridge-window/console/full-screen/](../../../design/core/bridge-window/console/full-screen/README.md). The two docs on the console became the [design/core/bridge-window/console/](../../../design/core/bridge-window/console/README.md) folder.
- The fallback and its size check are in [design/core/bridge-window/console/README.md](../../../design/core/bridge-window/console/README.md#fallback). Which console the bridge picks is in [design/core/bridge-window/launch.md](../../../design/core/bridge-window/launch.md#without-a-terminal), and `--plain` is in [design/core/bridge/settings.md](../../../design/core/bridge/settings.md).
- On 2026-12-15, in Windows Terminal and the VS Code terminal, the full screen drew the console, and the setup menus went from one question to the next with no log lines between them.
- In the same check, a terminal too small at the start used the line console, and so did `npm run dev -- --plain` in a large one. npm keeps a flag given before `--` for itself, so `npm run dev --plain` drew the full screen.

## Console log pane

Pull request: feat(core): scroll the full-screen console's log lines.

It numbered the pane's lines and laid out the pane from a view that follows the newest line or holds one. PgUp, PgDn, Home, and End move the view before the key table reads a key, and a view that reaches the newest row follows again.

Rows at the pane's edges count the lines above and below it, up to `999+`. The footer labels the scroll keys, Home, and End only while each acts.

- The view, the scroll keys, the count rows, and the key labels are in [design/core/bridge-window/console/full-screen/log-pane.md](../../../design/core/bridge-window/console/full-screen/log-pane.md). The scroll keys outside the key table are in [design/core/bridge-window/console/keys.md](../../../design/core/bridge-window/console/keys.md#status-line-and-keys).
- The full-screen design passed the length limit, and became the [design/core/bridge-window/console/full-screen/](../../../design/core/bridge-window/console/full-screen/README.md) folder.
- On 2026-12-15, in a running game, PgUp held the pane still while turns played, and End followed the newest line again. The key labels came after that check, and no running game has shown them yet.

## Console header

Pull request: feat(core): show the run status in the full-screen console's header.

It drew the run's status on one header row at the top of the full screen: the title, the model, the phase, the turn, and each limit as played over the limit. A narrow row drops parts in a set order and keeps the phase and a reached limit.

A row in the warning colour shows under it for each link that is down, and with MCP the row shows the turn alone.

Each console lays out its own header from the status summary, and Enter, which prints the status lines, is the line console's key alone.

- The header, its drop order, its link rows, and the size check that counts them are in [design/core/bridge-window/console/full-screen/layout.md](../../../design/core/bridge-window/console/full-screen/layout.md#header). Enter is in [design/core/bridge-window/console/keys.md](../../../design/core/bridge-window/console/keys.md#status-line-and-keys).
- The link text and each limit's unit moved into the shared [status summary](../../../design/core/bridge-window/control/status-summary.md), so the window and the console say the same thing.
- On 2026-12-16, in a running game with a model, the spend in the header changed after each model call.

## Console screens

Pull request: feat(core): show the menus in the full-screen console's pane.

It drew each menu at the rows its drawing gives it, so the **Limits** menu and the setup menus fill the full screen's pane, again on each resize. A long menu's more markers count the rows out of sight, as the log pane's count rows do, and Esc goes back one menu in the picker.

The focus stays with the key reader that waits, so the step needed no key reader for the whole session.

- The focus is in [design/core/bridge-window/console/keys.md](../../../design/core/bridge-window/console/keys.md#keys-and-focus). The render a drawing calls, and the screens in the pane, are in [design/core/bridge-window/console/full-screen/layout.md](../../../design/core/bridge-window/console/full-screen/layout.md#drawing).
- A menu's window, its count rows, and a back row with no row of its own are in [design/core/picker/terminal-menus.md](../../../design/core/picker/terminal-menus.md#menus-and-questions). Esc back one menu in the picker is in [design/core/picker/menus.md](../../../design/core/picker/menus.md).
- Held output only in the line console is in [design/core/bridge-window/console/limits-menu.md](../../../design/core/bridge-window/console/limits-menu.md#held-output).
- On 2026-12-16, in a running game, `l` and Esc swapped the pane, and `e` walked the setup menus in the pane, with Esc back one menu.
