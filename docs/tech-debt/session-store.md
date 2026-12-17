# Session status as one store

The control layer holds the run's status in the [session store](../design/core/bridge-window/control/session-store.md), but every control call still lives in `createControl` and its test, so every control feature edits both.

This debt blocks no phase or step. Do it before [control-commands.md](control-commands.md), which builds on it.

## Now

- `createControl` in `packages/core/bridge/src/control/runs.ts` sets the state through the store. It still holds the connection, limits, and session calls beside the run's start and stop. The setup calls live in `setup.ts` and `sign-in.ts`.
- `packages/core/bridge/test/control/runs.test.ts` was 1,064 lines on 2026-12-17, and it tests the calls left in `createControl` through it.
- The status types, such as `RunStatus`, live in `runs.ts`, and the store imports them from there.

## Proposal

Move each group of calls out of `createControl` into its own file that takes the store, then move the status types beside the store. The store sends each change at once, and the run's working parts stay out of it, as the store's [decisions](../design/core/bridge-window/control/session-store.md#decisions) say.

## Tasks

1. **Connection calls.** Move `connect` and `toMainMenu`, with the MCP server's start and close, and their tests. Commit: `refactor(core): move the connection calls out of the run control`.
2. **Limits calls.** Move `setLimits` and `useConfigValue`, with their tests. Commit: `refactor(core): move the limits calls out of the run control`.
3. **Session calls.** Move `ready`, the game link, the turn, and the model wait, with their tests. Commit: `refactor(core): move the session calls out of the run control`.
4. **Status types.** Move `RunStatus` and the types it holds into `session-store.ts`, and update their imports in the bridge and the page. Commit: `refactor(core): keep the status types beside the session store`.
5. **Close.** Delete this file and its index row.

## Done when

`runs.ts` holds only the run's start, stop, pause, resume, and quit, and the status types live beside the store.
