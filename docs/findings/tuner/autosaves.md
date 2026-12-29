# Autosaves in a folder of the mod's own

Status: confirmed. In a running game on Windows, the core mod saved every turn to its own folder, and those saves loaded as a hosted game and as a local game. The game's own autosaves can't be moved, but they can be off in the mod's games only.

Whether the mod can keep the autosaves of online and local games apart, as it can with [other saves](shared-saves.md#a-folder-of-the-mods-own).

## Questions

1. How long does the save hold up a late game? The test game was on turns 1 to 13, with files of about 0.7 MB.
2. Does the save at the start of a turn hold everything when a World Congress opens on that turn?

## What we know now

Confirmed on Windows with Civ VI 1.0.12.74, DirectX 11, on 2026-12-27:

### The game's own autosaves

- **Their folder is fixed.** `auto` and `auto/prev`, inside `Saves/Single/`, `Saves/Multi/`, and `Saves/Hotseat/`, are text in `CivilizationVI.exe`. No option names a folder. The only options are `AutoSaveFrequency` and `AutoSaveKeepCount`.
- **A new game drops the autosaves of the game before last.** It moves the files in `auto` to `auto/prev`, and the files that were in `prev` are gone. The game's list of autosaves shows only `auto`, checked with a save copied to `Saves/Multi/auto/prev/` on 2026-12-28.

  Loading a save as a hosted game didn't move them, and neither did a new game with the autosave off.
- **The game's autosave can be off.** With `AutoSaveFrequency` at 999999, set in the middle of a game, the game wrote no more autosaves, in a local and in a hosted game.
- **The options screen calls that value "All".** With **Turns between autosaves** on **All**, `UserOptions.txt` had 999999, and three turns of a hosted game wrote no autosave.
- **But that changes the player's options.** `Options.SetUserOption` without `Options.SaveOptions()` still reached `UserOptions.txt` after the game was left for the main menu, so it would hold for the player's other games too, unless [the mod puts it back](#a-switch-for-the-mods-games-only).

### The mod's own autosaves

- **A save at the start of each turn works.** `Network.SaveGame` with a `Path`, called when player 0's turn began, wrote a file on every turn. All three human seats were active, and none had played.
- **The game makes the folder.** `Saves/Sentient Systems/Local/auto/` didn't exist before the first save.
- **It works beside the game's autosave.** Both files were written on the same turn, about 0.25 s apart.
- **The call returns at once.** The game writes the file after it.
- **`IsAutosave = true` with a `Path` goes to that path too.** Without a `Path`, the save goes to `Saves/Single/auto/`.
- **The mod can delete old ones.** `UI.DeleteSavedGame(entry)` in `SentientSystemsCore_UI` removed a file that `UI.QuerySaveGameList` had listed. It returns nothing.
- **They load as either kind.** One from the local game loaded as a hosted game, and one from that hosted game loaded as a local game. The three seats were human, the turn style was the same, and the next round ended both times.

- **A load can leave that turn's autosave alone.** The agent players mod skips the turn that `GameConfiguration.IsSavedGame()` and the current turn give as its script loads. After a load of the turn 3 autosave, the file kept its time. Checked on 2026-12-28.
- **A mod can't move a save.** The game's `UI` calls for saves only list, date, and delete them, `os.rename` is `nil`, and there is no `io`. Checked on 2026-12-28, in the main menu and the game files.
- **A folder that doesn't exist lists as empty.** `UI.QuerySaveGameList` returned an ID for it, and the result had no files. Checked on 2026-12-28.
- **A file's date is a string of 18 digits.** Two dates from `UI.GetSaveGameModificationTimeRaw` compare in order. A date compared with a number raises an error. Checked on 2026-12-28.
- **The mod can keep only the newest ones.** With `AutoSaveKeepCount` at 2, the agent players mod left two of the files it counted after each of turns 3 to 6. Checked on 2026-12-28.

  After a load of a turn 3 save, with turns 5 and 6 on disk, turn 4 was saved and turn 5 was deleted. The file times from `UI.GetSaveGameModificationTimeRaw` set the order.
- **`Events.SaveComplete` tells the two autosaves apart.** Its location options were `SaveLocationOptions.AUTOSAVE` for the game's and 0 for the mod's. The mod's event came first on turns 2 to 5. Checked on 2026-12-28.
- **Two games use the same names.** With only the turn in the name, a second game wrote over the first game's files.

### A switch for the mod's games only

The core mod turned the game's autosave off in its own games and back on for all others, in every way out of a game that was tried:

- **The off value holds the player's setting.** The mod adds 900000 to it, so 900001 means off, and 1 before. Nothing else has to be stored. A setting of 999999 is off already, and stays.
- **A value in the game's configuration marks the mod's games.** The [turn style's setting](turns/turn-style-data.md#the-setting) was set in them and not in an ordinary game, also after a load.
- **The core mod's UI script loads early enough.** It ran before turn 1 began, and before the first turn after a load, so no autosave went to the wrong folder.
- **`Events.LeaveGameComplete` puts it back when the player loads another save.** It ran inside `Network.LeaveGame()`, which the game's load screen calls first.
- **`Events.ExitToMainMenu` and `Events.UserConfirmedClose` put it back on the other two ways out.** Both ran before the game wrote `UserOptions.txt`.
- **A crash usually leaves the file alone.** Ending the game's process in one of the mod's games left the player's setting in the file.
- **A crash after the options were saved leaves the off value.** The next ordinary game put it back as its UI script loaded, and autosaved its next turn. If the core mod is off by then, nothing puts it back.

The agent players mod has the switch as built. In a hosted game from its lobby, checked on 2026-12-28 with the setting at 1:

- **Only the mod autosaved.** Turns 1 and 2 wrote the mod's files, and none of the game's.
- **The pause menu's events come in time.** The setting was 1 with the menu open. Changed to 2 there, it was 900002 after the menu closed.
- **Both ways out put it back.** It was 1 after an exit to the main menu, and in `UserOptions.txt` after a quit to the desktop.
- **The main menu repairs it after a crash.** With the process ended after `Options.SaveOptions()`, the file had 900001. At the next start, the setting was 1 in the main menu.
- **An ordinary game autosaves as before.** A hosted game with no turn style wrote the game's autosaves on turns 1 and 2.

## Method

1. Copy the `auto` folders of `Saves` first, because a new game drops files from them.
2. Start a game with three human seats, as [turn-style-data.md](turns/turn-style-data.md#method) says.
3. In `SentientSystemsCore_UI`, save when player 0's turn starts:

	```lua
	Events.PlayerTurnActivated.Add(function(id)
		if id ~= 0 then return end
		local name = string.format("AutoSave_%04d", Game.GetCurrentGameTurn())
		Network.SaveGame({ Name = name, Path = folder .. name, Location = SaveLocations.LOCAL_STORAGE, Type = SaveTypes.SINGLE_PLAYER, IsAutosave = false, IsQuicksave = false })
	end)
	```

4. Play rounds with `AutoSaveFrequency` at 1, then at 999999, and list both folders on disk after each.
5. Load a file as each kind of game, as [shared-saves.md](shared-saves.md#method) says, and play a round.
6. Leave for the main menu, and compare `UserOptions.txt` with a copy from before the test.

7. For the switch, set `AutoSaveFrequency` to 1 in `UserOptions.txt`, and add this to `SentientSystemsCore_UI.lua`, where `ours` says whether the configuration has the mark:

	```lua
	local value = Options.GetUserOption("Gameplay", "AutoSaveFrequency")
	if ours and value < 900000 then
		Options.SetUserOption("Gameplay", "AutoSaveFrequency", value + 900000)
	elseif not ours and value > 900000 and value < 999999 then
		Options.SetUserOption("Gameplay", "AutoSaveFrequency", value - 900000)
	end
	```

8. Take 900000 off again in the three events, and leave a game in each way. For a crash, end the process, with and without `Options.SaveOptions()` before it.

## Results

| Game | Turns | `AutoSaveFrequency` | The game's autosaves | The mod's |
| --- | --- | --- | --- | --- |
| Local | 2 to 4 | 1 | Every turn | Every turn |
| Local | 5 and 6 | 999999 | None | Every turn |
| Hosted | 6 | 1 | Every turn | Every turn |
| Hosted | 7 to 11 | 999999 | None | Every turn |

Scripts played all three seats, with simultaneous turns.

The switch, with the player's setting at 1:

| Left | How | Setting after | Autosaves after |
| --- | --- | --- | --- |
| Local game of the mod | Main menu | 1 | In the next ordinary game |
| Hosted game of the mod | Main menu | 1 | Not checked |
| Local game of the mod | Loaded an ordinary save | 1 | In the ordinary game |
| Ordinary game | Loaded a save of the mod | 900001 | Only the mod's |
| Local game of the mod | Quit to the desktop | 1 | Not checked |
| Local game of the mod | Process ended | 1 | Not checked |
| Local game of the mod | Process ended after the options were saved | 900001, then 1 in the next ordinary game | In that game |

Date checked: running game on Windows on 2026-12-27, and on 2026-12-28 where a line says so.
