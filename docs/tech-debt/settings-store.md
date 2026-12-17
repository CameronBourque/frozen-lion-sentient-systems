# Settings as one store

Each setting that the bridge saves has its own save function and its own line that updates the config in memory, so a new saved setting edits both files and the caller.

This debt blocks no phase or step.

## Now

- `packages/core/bridge/src/load-config.ts` has `saveModel`, `saveLimits`, `saveApiKey`, `saveKeepPlanSignIn`, and `saveConnection`. Each calls `editConfig` with its own YAML path.
- After a save that works, the caller updates the config in memory: `config.model` and `config.providers` in `packages/core/bridge/src/control/setup.ts`, `config.connection` in `packages/core/bridge/src/control/runs.ts`, and `config.keepPlanSignIn` in `packages/core/bridge/src/control/sign-in.ts`.
- The zod schema in `packages/core/bridge/src/config.ts` already names every setting and its type.
- "Remember the last connection" (#311) added `saveConnection`, a field in `config.ts`, and a save in `runs.ts`, with tests for each.

## Proposal

One store, `packages/core/bridge/src/settings.ts`, owns the config file and the config in memory. `settings.get(key)` reads a setting.

`settings.save(key, value)` checks the value with the setting's schema, writes it to the YAML at the setting's path, and updates the copy in memory, or returns the error and keeps the value for the session.

The five save functions and the lines that update `config` go away.

A new saved setting is then one field in the schema and one `save` call.

## Questions

- Does an API key from the environment stay out of `save`, as it does now, so the file never holds a key that the user didn't type in?
- Do the comments that the example config file writes above each setting come from the schema's `describe` text, so the store writes them too?

## Done when

Every saved setting goes through `settings.save`, `load-config.ts` has no save function of its own, and no control file sets a field of `config`.
