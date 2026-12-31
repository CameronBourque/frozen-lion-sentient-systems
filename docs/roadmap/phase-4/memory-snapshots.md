# Memory snapshots

Copy the agents' memory under each save's checkpoint ID, and bring the right copy back when a game loads. Part of [phase 4](README.md).

The rules for a restore are in [memory.md](../../design/memory.md#restore), and those for the folder are in [its snapshots section](../../design/memory.md#snapshots).

## Tasks

1. **Folder.** Give the bridge the path of `Saves/Sentient Systems/Memory/` from the core mod, with `UI.GetSaveLocationPath`, in single player and in the mod's games. Add it to `SentientSystems_GetCheckpoints()`. Fall back to the config file's folder with a warning.

   Commit: `feat(core): find the folder for memory snapshots`.
2. **Snapshot.** When the core mod's line reports a save, copy every agent's memory folder under the save's ID. Then have the core mod keep that ID in the game as the last snapshot. Leave the saves that the bridge missed to the restore, which has to come before them.

   Commit: `feat(core): snapshot agent memory at each save`.
3. **Owner.** Give the agents' memory one owner in `src/memory/`, and send the turns, the memory tools, and the snapshots through it. Nothing changes in how the bridge acts.

   Commit: `refactor(core): give agent memory one owner`.
4. **Restore.** On each connect and each `GAME_READY`, have the owner check the memory's ID, restore, and make the missed snapshots, [in that order](../../design/memory.md#restore). Make turns and memory tools wait for it. Drop `startMemory` and the agent's `first` field.

   Test a new game, a turn line that comes before the restore is done, a cancelled turn that writes late, a memory tool called over HTTP, and IDs that can't be read.

   Also test a save with no ID, an ID with no snapshot, a load of an autosave that autosaves again, a bridge that restarts in the same game, one that missed a save, one that missed a load of another game, and one that restarts during turn 1.

   Commit: `feat(core): restore agent memory from the save's checkpoint`.

## Done when

After a load of an earlier save, each agent's plan and journal hold only the turns before that save. Two branches that reach the same turn each load their own memory, twice in a row. Your edit of a plan survives a restart of the bridge.

A single-player save and a save of the mod's own game both find their memory in the one folder.

## Record

- [design/memory.md](../../design/memory.md): the snapshots as built. Remove the stale memory section and its decision.
- [design/agents/game-load.md](../../design/agents/game-load.md#cancel-and-reset): what a load does to the memory.
- [design/agents/turn-loop/README.md](../../design/agents/turn-loop/README.md) and [answer-turns.md](../../design/agents/turn-loop/answer-turns.md): how a turn reads the memory, with no `startMemory`.
- [design/core/bridge/connect-and-load.md](../../design/core/bridge/connect-and-load.md): the restore on connect.
- [design/core/mod/game.md](../../design/core/mod/game.md#checkpoint-id): the folder's path and the last snapshot's ID.
