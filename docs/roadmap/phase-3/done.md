# Phase 3: done steps

The steps of [phase 3](README.md) that are done, each with the pull request it merged in, what it delivered, and where its results live. The step table's `#` column sets their order.

## Run lifecycle

Pull request: feat(core): start and stop runs from the control layer.

It moved the start and stop of a run from `src/main.ts` into the control layer, so one bridge can stop a run and start another from the turn in progress. It added the run status with its listener, and log record listeners. The bridge still exits after a stop until [Console keys](console-keys.md).

- The runs, the restart prompt, and the resync are in [design/core/bridge-window/runs.md](../../design/core/bridge-window/runs.md), and the calls in [design/core/bridge-window/control.md](../../design/core/bridge-window/control.md#calls).
- `onRecord` is in [design/core/logs.md](../../design/core/logs.md).
- A live game played a turn, stopped at `--turns 1`, and exited as before.

## Limit overrides

Pull request: feat(core): set limits for a session.

It added `sessionLimits` to the control layer, which holds the turn count and the spending limit overrides for one session in memory, and never writes the config file. A spending limit set during a run applies from the next model call, and the turn count counts from the turn in progress.

The status reports the turns left, the limits that apply, and the overrides. Nothing calls them outside the tests until [Console limits menu](console-limits.md) and [Window controls](window-controls.md).

- The overrides, the turn count, and the status are in [design/core/bridge-window/limits.md](../../design/core/bridge-window/limits.md), and the calls in [design/core/bridge-window/control.md](../../design/core/bridge-window/control.md#calls).
- The turn count's scope, one run, is in [design/agents/turn-loop/stopping.md](../../design/agents/turn-loop/stopping.md).
- The tests ran against the fake game. The [Console limits menu](console-limits.md) step checks a turn count in a running game.
