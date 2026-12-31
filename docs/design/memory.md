# Agent memory and save branching

The bridge owns agent memory, not the model. Each agent has private [memory files](#memory-files), and a checkpoint ID stored in each save lets the bridge restore the right memory after a reload or a branch.

## Memory files

The model keeps nothing between turns. At the start of each turn, the bridge loads the agent's memory into the prompt. The agent changes memory only through tools such as `update_plan` and `add_journal_entry`.

| File | Holds | How it changes |
| --- | --- | --- |
| Plan | The current strategy, a few lines | The agent overwrites it when the strategy changes |
| Relationships | One section per rival: grudges, promises, trust | The agent edits the section for that rival |
| Journal | A log of what happened | The agent appends entries. Deep strategic reviews compact old entries into a summary |

Each agent's files are private. No agent can read another agent's memory.

## Files on disk

`src/memory/store.ts` in the bridge reads and writes the files in `memory/player-<ID>/`, next to the config file. The caller passes the folder.

| File | Format | Tools |
| --- | --- | --- |
| `plan.md` | Markdown after YAML front matter | `update_plan` |
| `journal.md` | Markdown after YAML front matter, one `## Turn N` section per entry | `add_journal_entry` |
| `decisions.jsonl` | One JSON [decision record](agents/turn-loop/decision-records.md) per line | `record_decision`, `record_result` |

Phase 2 has no relationships file. Each file carries `schemaVersion`, as [versioning.md](versioning.md#bump-rules) requires: the front matter holds it for the Markdown files, and each line holds it for `decisions.jsonl`.

A missing file reads as empty. A file with no front matter, a line that doesn't parse, or another schema version moves to `<name>.unreadable-<time>` with a warning, and reads as empty. A later write then can't replace it.

The [MCP server](core/mcp-server/tools.md) gets the folder from its context's `memory` function, and the [prompt](agents/prompt.md#public-calls) shows the files' contents each turn.

## Stale memory

Until checkpoint IDs exist, `startMemory` checks the memory on the agent's first turn after the bridge starts or a game loads. Memory with an entry or record from a later turn, or any memory on turn 1, belongs to another game or a later save.

The bridge then moves the folder to `player-<ID>.old-<time>`, warns, and starts the agent with empty memory. Nothing is deleted.

A restart of the bridge during turn 1 also moves that turn's memory aside. [Phase 4](../roadmap/phase-4/README.md) replaces this rule with [checkpoint IDs](#checkpoint-ids).

## Checkpoint IDs

A reload can give an agent memories of turns that no longer exist. Branching saves make this worse. You can reload turn 50, play to turn 80 again, and then want the first turn 80 back. Two saves then share a turn number but hold different games.

The checkpoint ID fixes both cases:

1. The bridge makes a new UUID and copies every agent's memory under it, as a [snapshot](#snapshots).
2. It then sends the UUID to the core mod, whose gameplay script writes it into a property of the game.
3. Every save made after that carries the UUID inside it. This covers manual saves, autosaves, and renamed files.
4. When a game loads, the bridge reads the UUID and copies that snapshot back.

The bridge makes a new ID at three times:

- **Before each end turn goes out,** forced or held. The agent has finished with its memory by then, and an autosave can follow the end turn at once. A held end turn counts, because you can save before it goes out.

  A World Congress vote [ends the turn too](core/mod/actions/world-congress.md), so it counts as an end turn. `runAction` makes the ID for each action whose [spec](core/mod/actions/README.md#specs) says it ends the turn.

  An end turn that the core mod then refuses, such as for a blocker, leaves an ID that no turn ended on. The next one follows it.
- **After an agent answers a leader screen or a deal.** An answer can come outside the agent's turn, with no end turn after it. An answer during a turn makes an ID too, so the bridge needs no check of whose turn it is.
- **At the first agent turn of a game with no ID.** The agents start with empty memory.

Agents can play at the same time, so a save can come while one is in its turn. That save has the agent's orders so far, and its memory from the last checkpoint of any agent, which can hold notes from the unfinished turn. After a load, the agent gets its turn again.

`writeCheckpoint` in `src/memory/checkpoint.ts` writes the ID and [logs it](core/bridge/logs.md) with the one before it. When it can't, it warns, and the end turn still goes out. A save then names the checkpoint before it.

These rules apply to a restore:

- **The agents play in a copy.** The snapshot itself never changes, so you can load the same save twice.
- **A bridge that restarts keeps the memory it has,** when the save's ID is the memory's own. Your edits to a plan then stay. A load always restores.
- **A game with no ID, or an ID with no snapshot, starts with empty memory,** and the bridge warns. Memory that no snapshot holds moves aside first.

The save holds only the UUID, one short string, in a [property of the game](../findings/game-api.md#game-properties-for-checkpoint-ids). Saves keep it in single player and in a hosted game.

### Snapshots

The snapshots go beside the saves, in `Saves/Sentient Systems/Memory/<UUID>/player-<ID>/`. The memory that the agents play with stays [next to the config file](#files-on-disk).

- **Every kind of game uses the one folder.** Single-player saves stay in the game's own folder, and the [mod's games](agents/slot-type/game-modes.md#saves) have theirs. The UUID inside a save finds its snapshot from either one, also after you rename or move the save.
- **The core mod gives the bridge the path.** The game knows where its saves are, and one agent in single player needs only core.
- **With no such folder, the snapshots go next to the config file,** in `memory/checkpoints/`, and the bridge warns. That happens when the game gives no path, or when the bridge can't write there.
- **The bridge keeps all of them.** They are small text files. The game doesn't tell the bridge which saves you delete, and an uninstall of the app leaves them, as it leaves the saves.

## Decisions

| Decision | Reason |
| --- | --- |
| The bridge owns memory, and the agent edits it through tools | The model keeps nothing between turns |
| Checkpoint UUID in the save, memory in bridge files | Handles reloads and branches without size limits |
| The snapshots sit beside the saves, not next to the config file | A copy or a backup of the saves takes the memory with it, and the installed bridge and a developer's read the same snapshots |
| One folder of snapshots, not one for each save or each kind of game | Several saves can hold one UUID, and the bridge doesn't see a save that you rename or delete |
| The memory that the agents play with stays next to the config file | Agents write to it all through a turn, and the saves can be in a folder that OneDrive syncs, which can hold a file open. A snapshot is written once |
| All of an agent's memory in one folder | A snapshot is a copy of the folder, and a restore copies it back |
| The bridge makes the ID, and copies the memory before the game gets it | No save can then name a snapshot that doesn't exist, and the core mod needs no line for it |
| An ID comes before the end turn is checked, not after it goes through | The game can autosave as soon as the end turn goes out. An ID for a refused end turn costs one small snapshot |
| One ID for the game, not one for each agent | The metrics and the review need one path through the game's branches |
| The plan and journal are Markdown with YAML front matter | You read and edit them while you tune agents, and the front matter holds the schema version |
| A file the store can't read moves aside instead of being replaced | A hand edit or a newer bridge's file isn't lost, and the agent still plays |
| The decision tools read only `decisions.jsonl`, through the same function `readMemory` uses | A record costs the same however long the journal grows, and the two reads can't drift apart |
| Stale memory moves aside on turn 1 or an earlier turn, until checkpoint IDs exist | A new game or an older save otherwise hands the agent memories of turns that no longer exist |
