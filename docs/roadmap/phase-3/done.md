# Phase 3: done steps

The steps of [phase 3](README.md) that are done, each with the pull request it merged in, what it delivered, and where its results live. The step table's `#` column sets their order.

## Run lifecycle

Pull request: feat(core): start and stop runs from the control layer.

It moved the start and stop of a run from `src/main.ts` into the control layer, so one bridge can stop a run and start another from the turn in progress. It added the run status with its listener, and log record listeners. The bridge still exits after a stop until [Console keys](#console-keys).

- The runs, the restart prompt, and the resync are in [design/core/bridge-window/runs.md](../../design/core/bridge-window/runs.md), and the calls in [design/core/bridge-window/control.md](../../design/core/bridge-window/control.md#calls).
- `onRecord` is in [design/core/logs.md](../../design/core/logs.md).
- A live game played a turn, stopped at `--turns 1`, and exited as before.

## Limit overrides

Pull request: feat(core): set limits for a session.

It added `sessionLimits` to the control layer, which holds the turn count and the spending limit overrides for one session in memory, and never writes the config file. A spending limit set during a run applies from the next model call, and the turn count counts from the turn in progress.

The status reports the turns left, the limits that apply, and the overrides. Nothing calls them outside the tests until [Console limits menu](#console-limits-menu) and [Window sidebar](window-sidebar.md).

- The overrides, the turn count, and the status are in [design/core/bridge-window/limits.md](../../design/core/bridge-window/limits.md), and the calls in [design/core/bridge-window/control.md](../../design/core/bridge-window/control.md#calls).
- The turn count's scope, one run, is in [design/agents/turn-loop/stopping.md](../../design/agents/turn-loop/stopping.md).
- The tests ran against the fake game. The [Console limits menu](#console-limits-menu) step checks a turn count in a running game.

## Console keys

Pull request: feat(core): start and stop runs with keys in the console.

It gave the console status lines and the `s`, `x`, and `q` keys, so a terminal user starts, stops, and resumes runs in one bridge. Ctrl+C quits, and a press while a run stops exits at once.

Without a terminal, or with `--turns` or `--mcp`, the console reads no keys and the bridge still exits when the run stops.

- The status lines, the keys, Ctrl+C, and when the console reads keys are in [design/core/bridge-window/console.md](../../design/core/bridge-window/console.md).
- `quit()`, `exit`, and `exitAfterStop` are in [design/core/bridge-window/control.md](../../design/core/bridge-window/control.md).
- A stop that keeps the bridge open, and the resume with `s`, are in [design/agents/turn-loop/stopping.md](../../design/agents/turn-loop/stopping.md).
- On 2026-12-07, with `--end-turn-only` in a running game, `x` stopped the run with the bridge open, the game waited on the next turn, and `s` played that turn.
- In the same check, `q` and one Ctrl+C each stopped the run and exited. `--turns 1`, and `--turns 1` with a piped input, exited after one turn.

## Console limits menu

Pull request: feat(core): add the console limits menu.

It added the `l` key and the **Limits** menu, which sets the turn count and the spending limits for the session from the console, with **Use config value** for an override.

While the menu asks, the console holds its other lines, and the run pauses, so it spends nothing and its turn clock stands still.

The run's pause also came with the Space key, which pauses and resumes a run. The status lines now print only when the phase changes, and Enter prints them on demand.

- Held output, the **Limits** menu, the keys, and when the status lines print are in [design/core/bridge-window/console.md](../../design/core/bridge-window/console.md). The Back row, Esc, `askText`, and raw mode are in [design/core/picker.md](../../design/core/picker.md).
- The pause, its held steps, and the turn clock are in [design/agents/turn-loop/stopping.md](../../design/agents/turn-loop/stopping.md#pause). `pause()`, `resume()`, the `paused` phase, and what follows a stop are in [design/core/bridge-window/control.md](../../design/core/bridge-window/control.md#calls).
- On 2026-12-07, in a running game with `gpt-6.2-sol`, opening the menu during a turn let the model call in progress finish and held the next step until the menu closed. Esc went back to the status lines. A turn count of 1 set from the menu stopped the run after that turn.
- In the same session, with `turnMinutes: 1`, a turn paused for 1 minute 44 seconds resumed and ended with the agent's own `end_turn`, with no `turn_forced`.
- A first live check found that the console stopped reading keys after a few presses on Windows, Ctrl+C included. A probe showed that turning raw mode off and on around each key caused it.

  The fix keeps raw mode on for the session. After the fix, `x`, `q`, and Ctrl+C each stopped runs after menus and pauses.

## Console key line

Pull request: feat(core): show only the keys that act in the run's phase.

It gave each key in the console's key table the phases it acts in. The key line offers a key only in those phases, and the key reader passes over its press in the others. During `setup` the picker reads the keys, so the status lines show no key line and only Ctrl+C acts.

- The keys' phases and the key line in each phase are in [design/core/bridge-window/console.md](../../design/core/bridge-window/console.md#status-line-and-keys).
- On 2026-12-07, in a running game with `gpt-6.2-sol`, the key line showed `[x] Stop` and **Pause** while the run played, **Resume** while paused, only `l`, Enter, and `q` while it stopped, and `[s] Start` when idle. `x`, `s` again, the **Limits** menu on a paused run, and `q` each acted as before.
- That check found the `setup` key line printed above the picker, where the console reads no key, so the step took the keys out of `setup`. The tests cover it.

## Control API

Pull request: feat(core): serve the control layer to the bridge window.

It added `--window`, which starts the bridge for the bridge window. The bridge connects to the game and waits in `setup` until the window starts a run, reads no keys, asks nothing in the terminal, and stays open after a stop.

It serves the control layer on `127.0.0.1` with a token from its `READY` line: the status, the calls that start, stop, pause, and resume a run and set the limits, and a stream of status changes and log records. A `quit` line on stdin, or the end of stdin, quits the bridge.

The console's and the window's control files moved into `src/control/console/` and `src/control/window/`, apart from the shared layer.

- `--window`, the routes, their replies, the checks on each request, the events, and stdin are in [design/core/bridge-window/control.md](../../design/core/bridge-window/control.md#control-api). `frontEnd`, which decides when the console reads keys, is in [design/core/bridge-window/console.md](../../design/core/bridge-window/console.md).
- The tests call each route through `node:http` with and without the token, with a wrong `Host` and `Origin`, and with refused values. A test starts the bridge as its own process, reads the `READY` line, and checks that it exits with code 0 when stdin closes and on a `quit` line.
- On 2026-12-08, in a running game with `--window --end-turn-only`, the status read `setup` until the first start. With a turn count of 1 set over the API, `POST /start` played one turn and went `idle` with the bridge still open.
- In the same check, a second start played the next turn, `turns: 0` got 400, and a `quit` line exited the bridge.
- The stream showed each phase change from `setup` to `running`, `stopping`, and `idle`, with the log records between them.
- That check first failed on a game with every victory off, where the state sent `victories` as `[]`. The state now leaves the section out, as the metrics already did, and [design/core/mod/json.md](../../design/core/mod/json.md) says to do so for any object that can be empty.

## Setup module

Pull request: refactor(core): split the picker's rules from its menus.

It moved the picker's rules into `src/model/setup.ts`, apart from its menus, so the console's picker and the window's form read one copy.

`setupOptions` lists the run modes and providers with no I/O. `signInOptions` checks one provider's plan login. `modelOptions` lists a ready provider's models with their prices and efforts, and `checkSetup` names each field of a choice that can't play.

- The calls and their decisions are in [design/core/setup-module.md](../../design/core/setup-module.md). The picker reads its menus from them, as [design/core/picker.md](../../design/core/picker.md#menus) says, and the window's form will, as [design/core/bridge-window/setup.md](../../design/core/bridge-window/setup.md) says.
- The picker's tests passed with their expectations unchanged. Their ChatGPT plan fake became ready after a sign-in that works, as the real token store does, since `modelOptions` refuses a provider that isn't ready.
- New tests cover `setupOptions` for each run mode, `signInOptions` with the plan and the key each ready or not, `modelOptions` for a ready provider, one that isn't ready, and a failed list, and `checkSetup` for each field, with a saved model that is gone.
- The step found that a plan check opens an Agent SDK session, so `setupOptions` checks no plan login, and that a model list needs the provider's key or token, so the window holds a typed key in memory before **Save**. Both changed the window steps.

## Actions in the status

Pull request: feat(core): list the actions that act now in the status.

It gave the status the bridge session, the game link, and `actions`, one entry for each control call with whether it acts now and the reason when it doesn't. Each control call checks its own entry, and the console's key line and key reader read the same entries.

The session is `launching` until `ready()`, which `main.ts` calls once the front end is attached, and `quitting` from a quit or a stop that exits the bridge. Only `quit` acts while launching, and nothing acts while quitting.

- The session, the game link, `ready()`, and `actions` are in [design/core/bridge-window/control.md](../../design/core/bridge-window/control.md#session-and-game-link). The key line from `actions` is in [design/core/bridge-window/console.md](../../design/core/bridge-window/console.md#status-line-and-keys).
- **Bridge session** and **Game link** are in [glossary/core.md](../../glossary/core.md). The glossary passed the file length limit, so the step split it into [glossary/](../../glossary/README.md) by topic.
- New tests cover the actions in each session and phase, the refusals while launching and quitting, and the game link as the fake game drops the client and it connects again. The console's key line tests passed with their expected lines unchanged.
- Five tests had started a second run after a stop that exits the bridge, which the session now refuses. They use a bridge that stays open, as the console and the window do.
- The bridge's own stops, from a quit, the turn count, a turn, and the game's end, read only the phase, since a quit sets the session before it stops the run.
- The step found that `setup` means both "the picker asks" and "nothing is set up", so `actions` can't keep the console's keys out of `setup`. The console keeps that check, and [Setup command](setup-command.md) removes the phase.
