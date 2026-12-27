# One save list for both kinds of game

Status: confirmed. In a running game on Windows, the main menu listed single-player and multiplayer saves together. One save file loaded as a hosted game and as a local game.

How a load menu of the mod can show all its games, load each as either kind, and keep online games apart from local ones. How the seats survive a load is in [human-seat-saves.md](human-seat-saves.md).

## Questions

1. Can the mod tell an online game's autosave from a local one's? The game writes its autosaves to its own folders, and no field of a save was found that the mod can set.
2. Does a save of a game that a second person joined load as a local game? Nobody has joined one.

## What we know now

Confirmed on Windows with Civ VI 1.0.12.74, DirectX 11, on 2026-12-27:

### The list

- **The game lists one kind for each call.** `UI.QuerySaveGameList` takes the save type, and the answer comes in `LuaEvents.FileListQueryResults`. Two calls gave 106 single-player saves and 20 multiplayer saves within 4 s.
- **Each entry names its mods.** `EnabledMods` or `RequiredMods` holds the core mod's ID, so a menu can leave out other games. Of the single-player saves, 58 had the core mod.
- **That includes ordinary games.** The core mod was on in games that no agent played. Only a folder of the mod's own tells them apart.

### A folder of the mod's own

- **`Network.SaveGame` takes a path.** With `Path` set to a file in `Saves/Sentient Systems/Local/`, the game made the folder and saved there.
- **A query takes a folder.** The fifth argument of `UI.QuerySaveGameList` is the path to list.
- **In such a folder, the type doesn't matter.** Queries for single-player and multiplayer saves both returned the same file. The `Type` of an entry is the type that the query asked for.
- **Two folders can keep online and local games apart.** Each menu lists its own.
- **The query also returned a quicksave from another folder.** It asked for quicksaves, and the entry's `Path` shows the other folder.

### One file, either kind

- **One save loaded as both kinds.** A hosted game was saved on turn 6 with `SaveTypes.SINGLE_PLAYER`. It loaded with `INTERNET` defaults and `SERVER_TYPE_STEAM`, then with single-player defaults and `SERVER_TYPE_NONE`.
- **The game was the same both times.** The turn, the units, the three human seats, the active turn, and [the turn style](turn-style-data.md#the-setting) matched. In the local game, the core mod made the seats human again.
- **The local game went on.** Agent 2 ended its turn, and turn 7 began with all three seats human.

### What didn't work

- **A game mode of our own doesn't mark a save.** `GAMEMODE_SENTIENT_LOCAL` set in the game's configuration wasn't in `GameConfiguration.GetEnabledGameModesMetaString()`.
- **Two saves in one call.** The first `Network.SaveGame` returned true, and the second returned false and wrote no file.

## Method

1. In `MainMenu`, add a handler to `LuaEvents.FileListQueryResults` that keeps each list by its request ID.
2. Call this for `SaveTypes.SINGLE_PLAYER` and `SaveTypes.NETWORK_MULTIPLAYER`, with a folder as the last argument or without it:

	```lua
	UI.QuerySaveGameList(SaveLocations.LOCAL_STORAGE, saveType, SaveLocationOptions.NORMAL + SaveLocationOptions.LOAD_METADATA, SaveFileTypes.GAME_STATE, folder)
	```

3. In game, save with `Path` set to `<folder>/<name>`, and list the folder's files on disk.
4. Load the entry from the list with `Network.LoadGame(entry, serverType)`, after `GameConfiguration.SetToDefaults` for the kind of game. For a hosted game, call `Network.LaunchGame()` once `Network.IsInSession()` is true.
5. Print the turn, the seats, and the units after each load, and compare them.

## Results

| Folder | Saved from | Query for single-player | Query for multiplayer |
| --- | --- | --- | --- |
| `Saves/Sentient Systems/Local/` | A hosted game | Listed | Listed |
| A folder in `Saves/Single/` | A local game | Listed | Listed |

Date checked: running game on Windows on 2026-12-27.
