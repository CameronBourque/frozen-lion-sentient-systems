# Memory snapshots

Copy the agents' memory under each checkpoint ID, and bring the right copy back when a game loads. Part of [phase 4](README.md).

The folders and the rules are in [memory.md](../../design/memory.md#checkpoint-ids).

## Tasks

1. **Snapshot.** Copy every agent's memory folder under the new ID before the ID goes to the game, so that no save can name a snapshot that doesn't exist. Commit: `feat(core): snapshot agent memory at each checkpoint`.
2. **Restore.** When a game loads, or the bridge starts with another ID than the memory's own, copy the snapshot over the agents' memory. Drop the rule in `startMemory` that moves memory aside by its turn.

   Test a save with no ID, an ID with no snapshot, a bridge that restarts on the same ID, and one that restarts during turn 1. Commit: `feat(core): restore agent memory from the save's checkpoint`.

## Done when

After a load of an earlier save, each agent's plan and journal hold only the turns before that save. Two branches that reach the same turn each load their own memory, twice in a row. Your edit of a plan survives a restart of the bridge.

## Record

- [design/memory.md](../../design/memory.md): the snapshots as built. Remove the stale memory section and its decision.
- [design/agents/game-load.md](../../design/agents/game-load.md#cancel-and-reset): what a load does to the memory.
