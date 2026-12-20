# Memory snapshots

Snapshot each agent's memory under each checkpoint ID, and restore the snapshot when a game loads. Part of [phase 4](README.md).

## Tasks

1. **Snapshot.** On each new checkpoint ID, copy every agent's memory folder under that ID, next to `memory/player-<ID>/`. Commit: `feat(core): snapshot agent memory at each checkpoint`.
2. **Restore.** When a game loads, point the memory store at the snapshot for the save's ID. A save with no ID, or an ID with no snapshot, starts with empty memory and a warning. Commit: `feat(core): restore agent memory from the save's checkpoint`.
3. **Stale memory.** Remove the rule in `startMemory` that moves memory aside on turn 1 or an earlier turn. Commit: `refactor(core): drop the stale memory rule`.

## Done when

After a reload of an earlier save, each agent's plan and journal hold only the turns before that save. A second branch to the same turn restores the memory of the branch it loaded.

## Record

- [design/memory.md](../../design/memory.md): the snapshot folders, and remove the stale memory section and its decision.
