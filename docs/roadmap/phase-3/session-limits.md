# Session limits

Count each limit over the session, add the turn limit to the config file, and let a front end save a limit. Part of [phase 3](README.md).

## Tasks

1. **Session count.** Count the turns played and the spend from the start of the session. A limit set later adds what was played or spent before it, so a limit of 3 set after 5 turns reads 5 of 8. The status holds both numbers for each limit. Commit: `feat(core): count limits over the session`.
2. **Turn limit in the config file.** Add a turn limit to `limits` in `src/config.ts`, with -1 for none and a comment in the example file. Follow [versioning.md](../../design/versioning.md#bump-rules) for the schema version. Commit: `feat(core): add the turn limit to the config file`.
3. **Save.** Give `setLimits` and `setTurns` a `save` choice, which writes the value to the config file and keeps its comments, as `saveModel` does. Commit: `feat(core): save a limit to the config file`.

## Done when

Tests cover a limit set before and after turns are played, across two runs, and a saved limit that the next start of the bridge reads. In a running game, a turn limit of 1 set after one run stops the second run after one turn.

## Record

- [design/core/bridge-window/limits.md](../../design/core/bridge-window/limits.md): the session count, the turn limit, and saving.
- [design/core/settings.md](../../design/core/settings.md): the turn limit.
- [design/agents/turn-loop/stopping.md](../../design/agents/turn-loop/stopping.md): the turn count's scope.
