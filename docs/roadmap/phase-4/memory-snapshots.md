# Memory snapshots

Copy the agents' memory under each save's checkpoint ID, and bring the right copy back when a game loads. Part of [phase 4](README.md).

The rules are in [memory.md](../../design/memory.md#checkpoint-ids), and the folder is in [its snapshots section](../../design/memory.md#snapshots).

## Tasks

1. **Folder.** Give the bridge the path of `Saves/Sentient Systems/Memory/` from the core mod, with `UI.GetSaveLocationPath`, in single player and in the mod's games. Fall back to the config file's folder with a warning.

   Commit: `feat(core): find the folder for memory snapshots`.
2. **Snapshot.** When the core mod's line reports a save, copy every agent's memory folder under the save's ID. When the bridge connects, do the same for the saves it missed. Then have the core mod keep that ID in the game as the last snapshot.

   Commit: `feat(core): snapshot agent memory at each save`.
3. **Restore.** When a game loads, or the bridge starts and the memory's ID [no longer fits the game](../../design/memory.md#checkpoint-ids), copy the loaded save's snapshot over the agents' memory. Drop the rule in `startMemory` that moves memory aside by its turn.

   Test a save with no ID, an ID with no snapshot, a load of an autosave that autosaves again, a bridge that restarts in the same game, one that missed a save, and one that restarts during turn 1. Commit: `feat(core): restore agent memory from the save's checkpoint`.

## Done when

After a load of an earlier save, each agent's plan and journal hold only the turns before that save. Two branches that reach the same turn each load their own memory, twice in a row. Your edit of a plan survives a restart of the bridge.

A single-player save and a save of the mod's own game both find their memory in the one folder.

## Record

- [design/memory.md](../../design/memory.md): the snapshots as built. Remove the stale memory section and its decision.
- [design/agents/game-load.md](../../design/agents/game-load.md#cancel-and-reset): what a load does to the memory.
