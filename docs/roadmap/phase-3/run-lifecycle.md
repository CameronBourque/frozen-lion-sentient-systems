# Run lifecycle

Move the start and stop of a run out of `src/main.ts` into the control layer, so a run can stop and start again in one bridge. Part of [phase 3](README.md).

## Tasks

1. **Move the run code.** Move `startTurns`, `playTurns`, and `stopBridge` from `src/main.ts` into `createControl` in `src/control/runs.ts`, with `start()` and `stop()`. `src/main.ts` calls them and still exits after a stop, so nothing a user sees changes.

   Commit: `refactor(core): move run start and stop into the control layer`.
2. **Start again after a stop.** `stop()` stops the turn signal and keeps the tuner client open. `start()` after a stop builds a new turn signal, sets the run's spend to `noSpend()`, and calls `SentientSystems_Resync()`. Test both with `startGame` in `test/tuner/fake-game.ts`.

   Commit: `feat(core): start a new run after a stop`.
3. **Status.** Add `status()`, with the phase, model, run mode, turn, and run spend, as [control.md](../../design/core/bridge-window/control.md#calls) lists. Add `onStatus(listener)`, which calls the listener on each change. The turns left come in [Limit overrides](limit-overrides.md).

   Commit: `feat(core): report the run status from the control layer`.
4. **Log records.** Add `onRecord(listener)` to `Logger` in `src/log.ts`. It calls each listener with each record that the logger writes, after `hideHome`. Commit: `feat(core): let the control layer read log records`.

## Done when

- In a running game, the bridge plays a turn, stops at `--turns 1`, and exits as before.
- A test stops a run and starts another in one bridge, and the second run's first turn starts from the resync's `AGENT_TURN`.

## Record

- [design/core/bridge-window/runs.md](../../design/core/bridge-window/runs.md): name `src/control/runs.ts`.
- [design/core/logs.md](../../design/core/logs.md): add `onRecord`.
