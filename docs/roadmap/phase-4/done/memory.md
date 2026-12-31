# Phase 4: memory

The done steps of [phase 4](../README.md) about memory that follows a save, and the logs of play that no save kept. Part of the [done steps](README.md).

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

## Checkpoint ID in metrics

Pull request: feat(core): evaluate a game up to any checkpoint.

Each metrics line holds the checkpoint ID of its moment, so a report covers one branch of a game. It ends at the last win, or at the last turn played when nobody has won. `--at` ends it at any other checkpoint, and `--list` shows them.

A win uses up an ID too, and the bridge copies the agents' memory under it.

The checks ran on Windows on 2026-12-31, in one single-player game of the `smoke` preset with `--end-turn-only`. A script saved, loaded, and founded a city through the tuner.

- **An autosave.** After turns 1 to 21, a load of turn 10's autosave, and turns 10 to 15 again, the report ended at turn 15. It took turn 10 from the second branch and left out turns 16 to 21.
- **A save in the middle of a turn.** After a load of one from turn 10, a city was founded before the bridge was back. The report had 0 cities on turn 10, its start before the save, and 1 on turn 11.
- **A load with the bridge connected.** Turn 13 was loaded again in the middle of a run. The bridge wrote its `start` lines again under the new ID, and the run went on.
- **A win.** The rival lost its units in its own turn 12. The game wrote the next ID with the end screen up. The `final` line held the win's ID, and the bridge had a memory snapshot under it.
- **Play after the win.** After **Just One More Turn**, two turns, a load of turn 11, and one more turn, the report still ended at the win on turn 12, and warned about the later turns.
- **Any other end.** With `--at latest`, that report ended at turn 11. With the first try's last ID, it ended at turn 21.
- **Games from before the IDs.** The reports on 12 log files and on the smoke test's folder had the same content as the ones from `main`, apart from the new `checkpoint` field.
- **A win with the bridge off.** The win used up its ID, but no `final` line says who won. `--list` shows that ID as a save, and no report ends at it by default.
- **Not tested.** A hosted game, a win by another player, and a second win after playing on.

Where the results live:

- How a report picks its branch, and the options, are in [branch.md](../../../design/evaluation/branch.md).
- The field and the loaded turn are in [metrics-line.md](../../../design/evaluation/metrics-line.md#turns-and-failures), and the report's files are in [report.md](../../../design/evaluation/skill-measure/report.md).
- The ID that a win uses is in [game.md](../../../design/core/mod/game.md#checkpoint-id), and its line is in [load-and-end.md](../../../design/core/mod/lines/load-and-end.md#game-over-lines).

## Log cleanup

Pull request: feat(core): delete the logs of unsaved play.

When a new game starts, the bridge deletes the logs of play that no save or win kept, with their metrics and replay files. The core mod's `LOAD_READY` line says whether the game is new.

The checks ran on Windows on 2026-12-31, in single-player games with `--end-turn-only`, on a copy of a folder with 280 older logs. A script started, saved, loaded, and restarted the games through the tuner.

- **The old logs.** The first cleanup deleted 187 logs, none with a finished turn, an action, or a model call. All 85 older logs with one of those stayed.
- **Unsaved play.** Its log stayed at the main menu and after a load of another save. The next new game deleted it. In a later game, the metrics file went with the log.
- **Play after a load.** Its log and metrics file went too, and the log of the loaded save stayed.
- **A saved game and a game that a rival won.** Their logs stayed through every later cleanup.
- **Restart** in the pause menu counted as a new game, also from a loaded save. A save loaded as a hosted game didn't.
- **A bridge that connected in the middle of a new game** deleted nothing.
- **The first live run failed.** The cleanup ran on `LOAD_READY`, and the bridge lost the `GAME_READY` line after it. It now waits for the connect after the load.
- **Not tested.** A cleanup in a hosted game, a save made with the bridge off, a file that can't be deleted, and the buttons for **Restart** and the lobby's load. The script made the calls behind them.

Where the results live:

- When the cleanup runs, and which logs stay, is in [log-cleanup.md](../../../design/core/bridge/log-cleanup.md).
- The load signal is in [load-and-end.md](../../../design/core/mod/lines/load-and-end.md#load-signal), and what the game does is in [new-or-loaded.md](../../../findings/lua/new-or-loaded.md).
