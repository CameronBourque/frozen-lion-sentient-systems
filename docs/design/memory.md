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

`src/memory/store.ts` in the bridge reads and writes the files in `memory/player-<ID>/`, next to the config file. Each call takes the agent's folder, which the [owner](#restore) in `src/memory/agent-memory.ts` gives.

| File | Format | Tools |
| --- | --- | --- |
| `plan.md` | Markdown after YAML front matter | `update_plan` |
| `journal.md` | Markdown after YAML front matter, one `## Turn N` section per entry | `add_journal_entry` |
| `decisions.jsonl` | One JSON [decision record](agents/turn-loop/decision-records.md) per line | `record_decision`, `record_result` |

Phase 2 has no relationships file. Each file carries `schemaVersion`, as [versioning.md](versioning.md#bump-rules) requires: the front matter holds it for the Markdown files, and each line holds it for `decisions.jsonl`.

Beside those folders, `memory/checkpoint.json` holds the [ID of the next save](#checkpoint-ids), which will take this memory, and a `schemaVersion`. One file covers every agent, because a save holds them all.

A missing file reads as empty. A file with no front matter, a line that doesn't parse, or another schema version moves to `<name>.unreadable-<time>` with a warning, and reads as empty. A later write then can't replace it.

The [MCP server](core/mcp-server/tools.md) writes the files through its context's `memory`, and the [prompt](agents/prompt.md#public-calls) shows the files' contents each turn.

## Stale memory

Until the bridge [restores memory](#restore), `startMemory` checks the memory on the agent's first turn after the bridge starts or a game loads. Memory with an entry or record from a later turn, or any memory on turn 1, belongs to another game or a later save.

The bridge then moves the folder to `player-<ID>.old-<time>`, warns, and starts the agent with empty memory. Nothing is deleted.

A restart of the bridge during turn 1 also moves that turn's memory aside. The check runs only in an agent's turn, so an outside MCP client can still write to another game's memory. The [memory snapshots](../roadmap/phase-4/memory-snapshots.md) step replaces the check with the restore.

## Checkpoint IDs

A reload can give an agent memories of turns that no longer exist. Branching saves make this worse. You can reload turn 50, play to turn 80 again, and then want the first turn 80 back. Two saves then share a turn number but hold different games.

The checkpoint ID fixes both cases. Each save holds an ID of its own, and the bridge keeps the agents' memory of that moment under it:

1. The core mod keeps the ID for the next save in a property of the game. The next save takes it into its file, whichever way you or the game saves.
2. When the save is done, the core mod gives the game a new ID, and tells the bridge which one the save took.
3. The bridge copies every agent's memory under the save's ID, as a [snapshot](#snapshots), and logs the ID with the one before it.
4. When you load that save, the bridge reads its ID and copies the snapshot back. The core mod gives the game a new ID, so the next save can't take the loaded one again.

Only a save uses up an ID. An end turn makes none, and a save that fails keeps its ID for the next one. A new game gets its first ID as the core mod starts.

The core mod sees [every kind of save](../findings/lua/save-ids.md#what-we-know-now), and it makes the ID itself, so a save has one with the bridge off too. The ID is a UUID made from the time and random numbers, because the game's random numbers alone [repeat after a load](../findings/lua/save-ids.md#what-an-id-can-be-made-from).

A mod can write a second file as a save is done, as the agent players mod does for a [quicksave](agents/slot-type/game-modes.md#saves). The two can share an ID or have one each, and both hold the same moment.

Agents can play at the same time, so a save can come while one is in its turn. The save and its snapshot both hold that agent's work so far, and after a load, the agent gets its turn again.

The save holds only two UUIDs, short strings, each in a [property of the game](../findings/game-api.md#game-properties-for-checkpoint-ids). One is its own, and the other names the last snapshot before it. Saves keep them in single player and in a hosted game.

### Restore

One part of the bridge owns the memory that the agents play with, and the ID it is for. The turns and the memory tools reach the files only through its `use` call, so an outside MCP client follows the same rules as an agent.

When the bridge connects, and when a game loads, the owner compares the memory's ID with the game's. It works in this order:

1. It waits for each cancelled turn to end, so that turn can't write to the loaded game's memory.
2. If the memory doesn't fit the game, it restores the loaded save's snapshot.
3. It makes a snapshot for each save it missed. After a restore, that is every save since the load. If the memory fit, it is the save with the memory's ID and every one after it.
4. It writes the ID that the next save takes to `memory/checkpoint.json`.

Turns, memory tools, and the snapshots of new saves wait until it is done.

These rules apply:

- **The agents play in a copy.** The snapshot itself never changes, so you can load the same save twice.
- **A bridge that restarts in the same game keeps the memory it has.** Your edits to a plan then stay.

  The memory keeps the ID that the next save was to take when the bridge last saw the game. It still fits when that ID is the game's loaded one, one of its saves since the load, or its next one.
- **A save made while the bridge was off gets its snapshot when the bridge connects again,** because the memory didn't change meanwhile. The core mod lists the saves since the load for this.
- **The restore comes before those snapshots.** You can load another game while the bridge is off, and a load of an autosave [can autosave again at once](../findings/lua/save-ids.md#at-a-load). Either save would otherwise get the memory of the game before the load.
- **A save with no snapshot of its own uses the last one before it,** and the bridge warns. After each snapshot, the bridge has the core mod keep its ID in the game too, so the save names both. This covers a game that closed before the bridge was back.
- **A save with no snapshot at all starts with empty memory,** and the bridge warns. Memory that no snapshot holds moves aside first.
- **A new game starts with empty memory too.** A save with no ID looks the same to the bridge, so for both it warns only when it moves memory aside.
- **When the bridge can't read the game's IDs, the agents play on with the memory they have,** and the bridge warns. It makes no snapshots until a later check works, because the memory may be another game's. A save made meanwhile uses the last snapshot before it.

### Snapshots

The snapshots go beside the saves, in `Saves/Sentient Systems/Memory/<UUID>/player-<ID>/`. The memory that the agents play with stays [next to the config file](#files-on-disk).

- **Every kind of game uses the one folder.** Single-player saves stay in the game's own folder, and the [mod's games](agents/slot-type/game-modes.md#saves) have theirs. The UUID inside a save finds its snapshot from either one, also after you rename or move the save.
- **The core mod gives the bridge the path.** The game knows where its saves are, and one agent in single player needs only core.
- **A snapshot is whole or missing.** The bridge copies to a temporary folder and then renames it, so a crash can't leave half of one.
- **An ID names a folder only if it is a UUID.** A save can come from someone else, and its ID must not lead to another folder.
- **With no such folder, the snapshots go next to the config file,** in `memory/checkpoints/`, and the bridge warns. That happens when the game gives no path, or when the bridge can't write there.
- **The bridge keeps all of them.** They are small text files. The game doesn't tell the bridge which saves you delete, and an uninstall of the app leaves them, as it leaves the saves.

## Decisions

| Decision | Reason |
| --- | --- |
| The bridge owns memory, and the agent edits it through tools | The model keeps nothing between turns |
| Checkpoint UUID in the save, memory in bridge files | Handles reloads and branches without size limits |
| The snapshots sit beside the saves, not next to the config file | A copy or a backup of the saves takes the memory with it, and the installed bridge and a developer's read the same snapshots |
| One folder of snapshots for every kind of game | The bridge doesn't see a save that you move or rename, and the UUID inside it still finds its snapshot |
| The memory that the agents play with stays next to the config file | Agents write to it all through a turn, and the saves can be in a folder that OneDrive syncs, which can hold a file open. A snapshot is written once |
| All of an agent's memory in one folder | A snapshot is a copy of the folder, and a restore copies it back |
| One owner for the memory in the bridge, which turns and tools wait for | A turn can start before the IDs are read, and an outside client has no turn. A check in the turn loop would miss both |
| The memory's ID is in a file beside it, not only in the running bridge | A bridge that restarts has to tell a game that went on from another one |
| Each ID belongs to one save, not to an end turn | A load can only bring back a save. An ID for each end turn would leave most IDs with no save, and several saves in a turn with one ID |
| The game holds the ID of its next save, and gets a new one once that save is done | A mod learns of a save only after its file is written, so the ID has to be there before |
| The core mod makes the ID, not the bridge | It can switch at once, and while the bridge is off, so two saves in a row never share one |
| One ID for the game, not one for each agent | The metrics and the review need one path through the game's branches |
| The plan and journal are Markdown with YAML front matter | You read and edit them while you tune agents, and the front matter holds the schema version |
| A file the store can't read moves aside instead of being replaced | A hand edit or a newer bridge's file isn't lost, and the agent still plays |
| The decision tools read only `decisions.jsonl`, through the same function `readMemory` uses | A record costs the same however long the journal grows, and the two reads can't drift apart |
| Stale memory moves aside on turn 1 or an earlier turn, until the restore exists | A new game or an older save otherwise hands the agent memories of turns that no longer exist |
