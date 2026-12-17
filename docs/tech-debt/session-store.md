# Session status as one store

The control layer holds the run's status in the [session store](../design/core/bridge-window/control/session-store.md), but the status types still live in `runs.ts`, apart from the store.

This debt blocks no phase or step. Do it before [control-commands.md](control-commands.md), which builds on it.

## Now

- Each part of the control layer has its calls in its own file, and `createControl` in `packages/core/bridge/src/control/control.ts` joins them. `runs.ts` holds the run's calls.
- `RunStatus` and the types it holds, such as `RunPhase` and `SignInState`, still live in `runs.ts`. The store, the page, and the front ends import them from there.

## Proposal

Move the status types beside the store. The store sends each change at once, and the run's working parts stay out of it, as the store's [decisions](../design/core/bridge-window/control/session-store.md#decisions) say.

## Tasks

1. **Status types.** Move `RunStatus` and the types it holds into `session-store.ts`, and update their imports in the bridge and the page. Commit: `refactor(core): keep the status types beside the session store`.
2. **Close.** Delete this file and its index row.

## Done when

`runs.ts` holds only the run's calls, and the status types live beside the store.
