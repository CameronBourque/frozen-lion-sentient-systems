# Checkpoint IDs

Give each save a checkpoint ID of its own, which names the agents' memory of that moment. Part of [phase 4](README.md).

How an ID gets into a save is in [memory.md](../../design/memory.md#checkpoint-ids).

## Tasks

1. **Property.** Test whether [saves keep a game property](../../findings/game-api.md#game-properties-for-checkpoint-ids). Commit: `docs: test a game property across a reload`.
2. **Saves.** Test whether the core mod can [switch to a new ID after each save](../../findings/lua/save-ids.md) and at a load. Commit: `docs: test a new checkpoint ID after each save`.
3. **Core mod.** Make the ID in the UI script: one as it loads, and a new one each time `Events.SaveComplete` reports a save that worked. Print a line with the save's ID and the next one.

   Add `SentientSystems_GetCheckpoints()`, which returns the loaded ID, the IDs of the saves since the load, and the next one. `checkpoint` in `SentientSystems_GetGame()` is the next one.

   Remove `SentientSystems_SetCheckpoint` and the ID that the bridge writes before each end turn. Commit: `feat(core): give each save its own checkpoint ID`.
4. **Bridge.** Log each new ID with the one before it, from the line, and from `SentientSystems_GetCheckpoints()` when the bridge connects or a game loads. Commit: `feat(core): log each save's checkpoint ID`.

## Done when

A manual save, a quicksave, and an autosave each hold an ID of their own, also with the bridge off. After a load of each, the bridge logs a new ID with that save's ID as the one before it. An end turn with no save after it logs none.

## Record

- [design/core/mod/game.md](../../design/core/mod/game.md): the ID in the game facts, and how the core mod makes it.
- [design/core/mod/lines/README.md](../../design/core/mod/lines/README.md): the line for a save.
- [design/core/mod/actions/README.md](../../design/core/mod/actions/README.md#specs): a spec that ends the turn, with no ID before it.
- [design/core/bridge/logs.md](../../design/core/bridge/logs.md): the log event.
