# Session limits

Count every limit over the session, move the turn count into the config file, and let a front end save a limit. Part of [phase 3](README.md).

A session runs from the bridge's launch to its exit. Each limit counts from when it takes effect: the config file's limits at launch, and a limit set or reset later from that moment. So a turn count of 3 set after 5 turns reads 5 of 8, and a stop and a new **Start** change no count.

## Tasks

1. **Session count.** In `src/control/limits.ts`, make `sessionLimits` count the turns ended and the spend from launch, and hold for each limit the count when it took effect. Remove `countAgain`.

   Rename `tokensPerRun` and `costPerRun` to `tokensPerSession` and `costPerSession`. Set `SCHEMA_VERSION` to 2, and add the config file's first migration, which renames the two keys of a version 1 file when it loads.

   The status holds the count and the limit for each limit, and its spend is the session's. The `stopped` line keeps the run's spend. The start action refuses, with the limit's name as its reason, while a limit is reached. Commit: `feat(core): count limits over the session`.
2. **Turn count in the config file.** Add `turnsPerSession` to `limits` in `src/config.ts`, with -1 for none and a comment in the example file. It is a new setting with a default, so it needs no migration, as [versioning.md](../../design/versioning.md#bump-rules) says.

   `setLimits` then sets the turn count as it sets the others. Remove `setTurns`, `POST /turns`, and the `"turns"` limit name, and point `--turns` and the console's **Limits** menu at `turnsPerSession`. Commit: `feat(core): add the turn count to the config file`.
3. **Save.** Give `setLimits` a `save` choice. It writes the values given to the config file and keeps its comments, as `saveModel` does. A save that fails still applies the limit and logs a warning.

   The limit keeps counting from when it was set, and the next launch counts it from 0. Commit: `feat(core): save a limit to the config file`.

## Done when

Tests cover these cases:

- a limit set before turns are played, and one set after, across two runs,
- **Use config value** after turns are played, which counts the config value from that moment,
- a start that refuses while a limit is reached,
- a version 1 config file that loads with the renamed keys,
- a saved limit that the next launch reads, with the file's comments kept.

In a running game, a turn count of 1 set after one run stops the second run after one turn, and a third **Start** refuses until the limit goes up.

## Record

- [design/core/bridge-window/limits.md](../../design/core/bridge-window/limits.md): the session count, when each limit takes effect, the turn count, and saving. Rewrite the decision on overrides in memory.
- [design/core/bridge-window/runs.md](../../design/core/bridge-window/runs.md): **Start** no longer zeroes the spend. Rewrite the decision that the run spending limits count one run.
- [design/agents/turn-loop/stopping.md](../../design/agents/turn-loop/stopping.md): the session limits in place of the run limits and `--turns`' count, and the decision on the run spending limit.
- [design/core/settings.md](../../design/core/settings.md): `turnsPerSession`, the renamed keys, and the migration.
- [design/core/bridge-window/control.md](../../design/core/bridge-window/control.md): the routes and calls without `setTurns` and `POST /turns`, and the start's new reason.
- [design/core/bridge-window/console.md](../../design/core/bridge-window/console.md): the spend line counts the session.
- [design/agents/turn-loop/README.md](../../design/agents/turn-loop/README.md), [design/core/anthropic-agent-sdk-runner.md](../../design/core/anthropic-agent-sdk-runner.md), and [design/core/subscription-token.md](../../design/core/subscription-token.md): "session spending limit" in place of "run spending limit".
- [findings/agent-runs/smoke-test.md](../../findings/agent-runs/smoke-test.md#method): `tokensPerSession` in the method. The results keep the names they ran with.
