# Limit overrides

Let the control layer set the turn count and the spending limits for the session, without writing the config file. Part of [phase 3](README.md).

## Tasks

1. **Read limits through a getter.** The agent loop reads `limits` through a function in its context, in place of the config object, so a new value applies from the next model call. No behavior changes. Commit: `refactor(core): read the spending limits through a getter`.
2. **Spending limit overrides.** Add `setLimits(changes)` and `useConfigValue(name)` in `src/control/limits.ts` for `tokensPerTurn`, `tokensPerRun`, `costPerTurn`, and `costPerRun`. Each value goes through `LIMITS` in `src/config.ts`, and a refused value returns the schema's message.

   Nothing writes the config file. Commit: `feat(core): override the spending limits for a session`.
3. **Turn count from the turn in progress.** Add `setTurns(n)`, which counts n agent turns from the turn in progress, or from the next `start()`. Each `start()` counts again. `--turns` calls `setTurns` before the first run. Replace the `ended === turns` check in `src/control/runs.ts`.

   Commit: `feat(core): count the turn limit from the turn in progress`.
4. **Status.** Add the turns left, the effective limits, and which limits are overrides to `status()`. Commit: `feat(core): report the turns left and the limit overrides`.

## Done when

- Tests cover a limit set during a run that stops it at the next model call, a refused value, `useConfigValue`, and a turn count set mid-run.
- The config file is unchanged after each test.

## Record

- [design/core/bridge-window/limits.md](../../design/core/bridge-window/limits.md): name `src/control/limits.ts`.
