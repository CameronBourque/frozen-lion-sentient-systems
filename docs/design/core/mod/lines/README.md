# Core mod lines

The lines the core mod prints for the bridge, their format, and the short ones: action lines, the save line, and the version report. Part of the [core mod](../README.md).

| File | Covers |
| --- | --- |
| [turns.md](turns.md) | The turn events, the session signal, the resync that repeats them, and the game option warnings |
| [load-and-end.md](load-and-end.md) | The load line and load signal, the exit line, and the game over lines |
| [errors.md](errors.md) | How a Lua error in an event handler, or a missing file, reaches the bridge |

## Tagged lines

Every line the bridge must read has the form `[SENTIENTSYSTEMS] <KIND> <args>`, joined with spaces. `SentientSystems_Print` in `Scripts/SentientSystemsCore_Common.lua` prints them.

The tuner adds the state's name in front, so the bridge receives lines such as `SentientSystemsCore_UI: [SENTIENTSYSTEMS] AGENT_TURN 0`. See [findings/tuner/protocol.md](../../../../findings/tuner/protocol.md#what-we-know-now).

## Action lines

When a game event ends an open [watch](../actions/changes.md#watches), the UI script prints `ACTION_DONE <token>`, with the token the action's result gave. The bridge waits for the line, then reads the changed records. The game's own events, with no watch open, print nothing.

## Save line

After each save that worked, the UI script prints `GAME_SAVED <ID> <next ID>`, with the save's [checkpoint ID](../game.md#checkpoint-id) and the one that the next save takes.

## Version report

`SentientSystems_GetVersion()` in the UI script reads `<Properties><Version>` from the mod's `.modinfo` and prints `CORE_VERSION <version>`. See [versioning.md](../../../versioning.md#release-flow).

## Decisions

| Decision | Reason |
| --- | --- |
| Lines for the bridge start with `[SENTIENTSYSTEMS]` | The tuner carries every print from every state, including the game's and other mods'. The tag lets the bridge pick out its own lines, and another mod's `AGENT_TURN` print can't start an agent turn |
