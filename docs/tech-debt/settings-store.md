# Settings as one store

Each setting that the bridge saves has its own save function and its own line that updates the config in memory, so a new saved setting edits both files and the caller.

This debt blocks no phase or step.

## Now

- `packages/core/bridge/src/load-config.ts` has `saveModel`, `saveLimits`, `saveApiKey`, `saveKeepPlanSignIn`, and `saveConnection`. Each calls `editConfig` with its own YAML path.
- After a save that works, the caller updates the config in memory, in `packages/core/bridge/src/control/`: `config.model` and `config.providers` in `setup.ts`, `config.connection` in `connection.ts`, and `config.keepPlanSignIn` in `sign-in.ts`.
- `sessionLimits` in `control/limits.ts` copies `config.limits` at launch, and its `saved` updates that copy after a save.
- `scripts/ask.ts` calls `saveModel` and sets `config.providers` itself.
- A failed save keeps the old value in memory for the model, the connection, and `keepPlanSignIn`, and the new value for the limits and an API key. `keepPlanSignIn` still passes the new value to each provider, so the providers and `config` disagree.
- "Remember the last connection" (#311) added `saveConnection`, a field in `config.ts`, and a save in `runs.ts`, with tests for each.

## Proposal

The [settings store](../design/core/bridge/settings.md#settings-store) in `src/settings.ts` owns the config in memory and the file. Each caller moves to its `set` and `save`, then the save functions go away.

An API key from the environment stays out of the file because `save` writes only the fields it is given. The example file's comments stay hand-written, since no saved setting needs them from the schema.

## Tasks

1. Add `settingsStore` in `src/settings.ts`, with `set` and `save`, and return it from `startConfig`. No caller moves.
2. Move the connection in `control/connection.ts` to `settings.save`.
3. Move `keepPlanSignIn` in `control/sign-in.ts` to `settings.save`.
4. Move the model and the API key in `control/setup.ts` and `scripts/ask.ts` to `settings.set` and `settings.save`.
5. Make `sessionLimits` read its base limits from the store, and drop its own copy and `saved`.
6. Delete the five save functions, `withModel`, and `withLimits`, drop `config` and `path` from `startConfig`'s result, and move this file's decisions into [settings.md](../design/core/bridge/settings.md).

## Done when

Every saved setting goes through `settings.save`, `load-config.ts` has no save function of its own, and no control file sets a field of `config`.
