# Phase 4: memory

The done steps of [phase 4](../README.md) about memory that follows a save. Part of the [done steps](README.md).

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

## Memory snapshots

Pull request: feat(core): restore agent memory from the save's checkpoint.

Each save gets a copy of the agents' memory, and a load brings the right copy back. One part of the bridge owns the memory, and turns and memory tools wait for it during a load.

The checks ran on Windows on 2026-12-31, in single-player games of the `smoke` preset and in a private hosted game with two agents.

- **Branches.** Two saves on the same turn each loaded their own memory, twice in a row. An earlier save brought back only its own.
- **During a load.** No read got the memory of the game before, and a turn from before the load couldn't write. The first live run failed here: the connection drops after `GAME_READY`, before the bridge can read the IDs. The wait now lasts until the reconnect.
- **A bridge that was off.** An edit by hand survived a restart. A save it missed got its copy, and a load it missed was restored once it connected.
- **Autosaves.** In a run of two turns with `--end-turn-only`, the bridge copied the memory at the first autosave. The second came as the bridge stopped, and got its copy on the next connect. A loaded autosave that saved again at once gave that save the loaded memory.
- **A new game** started with empty memory.
- **The mod's games.** A hosted game's save in the mod's own folder found its snapshot in the same folder as the single-player ones.
- **Not tested.** A turn with a model across a load, a local game of the mod's, and the lobby's own load button. The probe hosted and loaded the game with `Network` calls.

Where the results live:

- The rules for a restore and the snapshots' folder are in [design/memory.md](../../../design/memory.md#restore).
- What a load does to a turn is in [game-load.md](../../../design/agents/game-load.md#cancel-and-reset).
- What the bridge does on each connect is in [connect-and-load.md](../../../design/core/bridge/connect-and-load.md), and the core mod's part is in [game.md](../../../design/core/mod/game.md#checkpoint-id).
