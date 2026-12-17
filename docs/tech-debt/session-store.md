# Session status as one store

The control layer keeps the run's status in loose variables and sends it by hand after each change, so every control feature edits `createControl` and its test.

This debt blocks no phase or step. Do it before [control-commands.md](control-commands.md), which builds on it.

## Now

- `createControl` in `packages/core/bridge/src/control/runs.ts` is 683 lines. On 2026-12-16 it held 15 `let` variables, such as `phase`, `session`, `connection`, `game`, `modelWait`, `turn`, `checking`, and `signInState`, and called `changed()` in 16 places.
- `status()` builds `RunStatus` from those variables, and `changed()` sends it to each listener. A change that forgets `changed()` leaves the window and the console behind until the next one.
- `packages/core/bridge/test/control/runs.test.ts` is 1,544 lines and tests every control call through `createControl`.

## Proposal

Keep the status in one object in a store, `packages/core/bridge/src/control/session-store.ts`.

`get()` returns the status, `set(patch)` merges a change and sends the status once, and `listen(listener)` returns the call that stops it.

`actions` comes from the rest of the status on each `get()`, as `actionsFor` gives it now.

`runs.ts` keeps only what starts and stops a run. Each other call reads and sets the store, so its test needs only a store and the call.

## Questions

- Does `set` send the status at once, or once a microtask later, so a call that sets several fields sends one status?
- Do the parts that only the run uses, such as `agents` and `spendAtStart`, stay out of the store, since no front end reads them?

## Done when

`RunStatus` lives in one store, no call in `runs.ts` calls `changed()`, and `runs.ts` holds only the run's start and stop.
