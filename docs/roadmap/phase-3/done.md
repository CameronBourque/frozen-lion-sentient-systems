# Phase 3: done steps

The steps of [phase 3](README.md) that are done, each with the pull request it merged in, what it delivered, and where its results live. The step table's `#` column sets their order.

## Run lifecycle

Pull request: feat(core): start and stop runs from the control layer.

It moved the start and stop of a run from `src/main.ts` into the control layer, so one bridge can stop a run and start another from the turn in progress. It added the run status with its listener, and log record listeners. The bridge still exits after a stop until [Console keys](console-keys.md).

- The runs, the restart prompt, and the resync are in [design/core/bridge-window/runs.md](../../design/core/bridge-window/runs.md), and the calls in [design/core/bridge-window/control.md](../../design/core/bridge-window/control.md#calls).
- `onRecord` is in [design/core/logs.md](../../design/core/logs.md).
- A live game played a turn, stopped at `--turns 1`, and exited as before.
