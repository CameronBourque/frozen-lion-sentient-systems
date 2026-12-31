# An ID for each save

Status: confirmed. In a running game on Windows, the core mod's UI script gave each manual save, quicksave, and autosave an ID of its own, and each save had the right one after a load.

Whether a mod can tell one save from another by an ID inside it. How a game property holds the ID is in [game-api.md](../game-api.md#game-properties-for-checkpoint-ids).

## Questions

1. Do the agent players mod's own autosaves get their IDs in the same way? They are saves with a `Path`, and [the event reports them](../tuner/autosaves.md#the-mods-own-autosaves).

## What we know now

Each point was tested on 2026-12-31, in the `smoke` preset's game.

### After a save

- **A handler for `Events.SaveComplete` can switch the ID at once.** The game held the ID of the next save beforehand. The handler wrote a new one through the gameplay script, and the finished save kept the old one.
- **It works for every kind of save.** Each save had its own ID after a manual save, a quicksave, and the game's autosave after an end turn.
- **The event comes 45 to 80 ms after the call** for a save from Lua. The autosave's came 1.9 s after the end turn's request.
- **A write after the call still goes into the file.** An ID written right after `Network.SaveGame`, in the same Lua call, was the one in the save. So the switch has to wait for the event.
- **A save that fails has another result.** The event's first argument was 0 for a save that worked, and 3 for a `Path` on a drive that doesn't exist. `Network.SaveGame` returned true for both.
- **A second file can have its own ID.** The handler switched the ID after a quicksave and then saved a copy. The copy had the new ID.

### At a load

- **The UI script can read and switch the ID as it loads.** It read the save's ID, and its write stayed. It did so in all seven loads, one of them as a hosted game.
- **A save made after that has the new ID.** One made in the hosted game had the ID written at its load.
- **A load of an autosave can autosave again.** After a load of turn 2's autosave, the game made another one within 2 s. It had the ID written at the load.

### What an ID can be made from

- **`math.random` repeats itself.** Three of the seven loads, all in one run of Civ VI, gave the same first three numbers. An ID needs more than random numbers.
- **`os.time`, `os.clock`, and `os.date` work in the UI script.** `os.time()` gave the seconds since 1970.

## Method

1. End the core mod's UI script with lines that read the ID with `ExposedMembers.SentientSystems.getCheckpoint()`, write a new one with `setCheckpoint`, and keep both in a global with three `math.random(0, 65535)` numbers.
2. In a new game, set an ID. Add a handler for `Events.SaveComplete` that writes the next ID, and notes the old one and the event's arguments. After a quicksave, have it save a copy.
3. Call `Network.SaveGame` for a manual save, for one with an ID written right after it, for a quicksave, and for one with a bad `Path`. Then end the turn with `SentientSystems_EndTurn(0, true)`.
4. Load each save as in [game-mode.md](setup-screen/game-mode.md#method), step 9, and print the global.
5. Load one save as a hosted game, with `GameModeTypes.INTERNET` and `SERVER_TYPE_STEAM`, and call `Network.LaunchGame()` once `Network.IsInSession()` is true. Save there, and load that save.

## Results

| Save | ID in the game at the save | ID after the load |
| --- | --- | --- |
| Manual save | `id-1` | `id-1` |
| The same save, loaded as a hosted game | `id-1` | `id-1` |
| Manual save, with an ID written after the call | `id-3`, then `late` | `late` |
| Quicksave | `id-4` | `id-4` |
| A copy, saved in the quicksave's event | `id-5` | `id-5` |
| Autosave of turn 2 | `id-7` | `id-7` |
| Manual save in the hosted game | `boot-1798701426` | `boot-1798701426` |

Date checked: running game on Windows, 2026-12-31.
