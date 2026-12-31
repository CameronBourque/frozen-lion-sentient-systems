# Phase 4: memory

The done step of [phase 4](../README.md) about memory that follows a save. Part of the [done steps](README.md).

## Checkpoint IDs

Pull request: feat(core): give each save its own checkpoint ID.

Every save holds a checkpoint ID of its own, which will name the agents' memory of that moment. The core mod makes the IDs, also while the bridge is off. The bridge logs each new ID with the ones before it on its branch.

The checks ran on Windows on 2026-12-31, in single-player games of the `smoke` preset.

- **Saves.** A manual save, a quicksave, and an autosave each had an ID of their own.
- **Loads.** After a load of each, the bridge logged a new ID, with that save's ID first in the ones before it. The loaded autosave had saved again before the bridge was back, and the bridge listed that save too.
- **A bridge that was off.** It listed the save it had missed once it connected.
- **A refused end turn.** With no save after it, the bridge logged no ID.
- **Not tested.** The agent players mod's own autosaves, and the finished scripts in a hosted game. A test script gave out the IDs in the hosted game of the findings.

Where the results live:

- What an ID is for, and why each belongs to one save, is in [design/memory.md](../../../design/memory.md#checkpoint-ids).
- How the core mod makes and lists the IDs is in [game.md](../../../design/core/mod/game.md#checkpoint-id), and the line for a save is in [lines/README.md](../../../design/core/mod/lines/README.md#save-line).
- What the bridge reads is in [connect-and-load.md](../../../design/core/bridge/connect-and-load.md), and its log event is in [logs.md](../../../design/core/bridge/logs.md).
- What the game does is in [save-ids.md](../../../findings/lua/save-ids.md) and [game-api.md](../../../findings/game-api.md#game-properties-for-checkpoint-ids).
