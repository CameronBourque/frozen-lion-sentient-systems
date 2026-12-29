# Save and load screens

Status: confirmed. In a running game on Windows, the game's own save screen saved to the mod's folder, only in games with the mod's turn style. A copy of the game's load screen, opened from the main menu, listed that folder and loaded from it.

How the mod can point the game's save screen, quicksaves, and load screen at [a folder of its own](../tuner/shared-saves.md#a-folder-of-the-mods-own), and leave other games alone. See the [Lua findings](README.md).

## Questions

None open.

## What we know now

Confirmed on Windows with Civ VI 1.0.12.74, DirectX 11, on 2026-12-28, unless a line says otherwise:

### The folder's path

- **Lua can work it out.** `UI.GetSaveLocationPath(SaveLocations.LOCAL_STORAGE, SaveTypes.SINGLE_PLAYER, SaveLocationOptions.NO_OPTIONS)` returned the full path of `Saves/Single`, with forward slashes. The mod's folder is beside it.
- **It works in both places.** The call returned the same path in the main menu and in game.

### The save screen

- **A mod can replace its script and keep the game's.** A `ReplaceUIScript` action on the `SaveGameMenu` context ran a script that starts with `include("SaveGameMenu")`. The Civ Royale scenario does the same.
- **Two overrides send it to the folder.** `InitializeDirectoryBrowsing` sets `g_CurrentDirectoryPath`, which the screen lists. A `Network` table in that Lua state adds a `Path` to each save that has none.
- **New saves and overwrites both went there.** The game made the folder on the first save. The overwrite question showed for a name that was in the folder.
- **The game has two of these screens.** `SaveGameMenu` is in the state list twice in game, and the action replaced both.
- **It shows any script's list.** Its `OnFileListQueryResults` gets the result of every query and doesn't check the ID. From game files.

  With a replaced one that compares the ID with `g_LastFileQueryRequestID`, the open screen kept its own two files when another script's list arrived.
- **A save to the cloud has no path.** `OnActionButton` sends it to the cloud's own location. From game files.

  With the cloud service on, the **Cloud** box was off in a hosted game and on in an ordinary local game. A show handler that calls the game's `OnShow` and then turns the box off kept it off in a local game.

### Only in the mod's games

- **A criterion on the turn style is enough.** The action's `ActionCriteria` matched any of the three values of [`SENTIENT_SYSTEMS_TURN_STYLE`](../../design/agents/slot-type/game-modes.md#turn-styles). A new ordinary game with the test mod on kept the game's script, and its save went to `Saves/Single/`.
- **It follows each load.** From an ordinary game, a load of the mod's save replaced the script. From the mod's game, a load of the ordinary save brought the game's script back. Neither went through the main menu.
- **The player's options don't change.** `UserOptions.txt` was the same before and after the test.

### Quicksaves

- **Both ways to quicksave use the same folder.** The handlers of the key, in `InGame`, and of the pause menu's button, in `InGameTopOptionsMenu`, each wrote `Saves/Multi/quick/quicksave.Civ6Save` in a hosted game.
- **Neither script suits a replacement.** A comment in `InGame.lua` says that mods can't replace it in part. The expansions already replace `InGameTopOptionsMenu`. From game files.
- **`Events.SaveComplete` tells of both.** Its arguments were the result, the save type, the location options, and the file type. The options were `SaveLocationOptions.QUICKSAVE` for a quicksave and 0 for a save from the screen.
- **A handler can save again there.** After a quicksave, a UI script's handler for that event called `Network.SaveGame` with a `Path` in the mod's folder and `IsQuicksave` false. The second file was written about 0.1 s after the first, and its own event had the options at 0.
- **The key and the button each make two files.** With that handler, one press of F5 and one call of the button's handler wrote both files each, and `Events.SaveComplete` fired twice each time.
- **A quicksave takes a path too.** With `IsQuicksave` true and a `Path`, the file went to that path.

### The load screen

- **A context of the mod's own can be the game's screen.** Its `.xml` holds only `<Include File="LoadGameMenu"/>`, and its `.lua` starts with `include("LoadGameMenu")`. The screen drew as the game's own, with its controls and its list.
- **The same override lists the folder.** `InitializeDirectoryBrowsing` works there as on the save screen.
- **The game's quicksave shows in the list.** The screen asks for quicksaves too, and got the one in `Saves/Multi/quick/`. A replaced `OnFileListQueryResults` that drops each entry with `IsQuicksave` left only the folder's files.
- **The Autosaves box can list a folder too.** A replaced `SetupFileList` set `g_CurrentDirectoryPath` to the `auto` folder and called the game's with `g_ShowAutoSaves` false. The list had only that folder's files, and one of them loaded.
- **It loads with the seats.** With `INTERNET` defaults and `SERVER_TYPE_STEAM`, **Load Game** opened a session, and a [launch handler](front-end/own-lobby.md#loading-a-save) started the game. The three human seats, the marks, and the turn style were as saved.
- **It opens again after a game.** `ContextPtr:LoadNewContext` found the mod's files after an exit to the main menu. Give the context an ID as the third argument, or the tuner can't match its state.
- **It can include a file of the mod's own.** The front-end `ImportFiles` action listed that file too. `include` found it when the lobby first opened after a game. [Another test](front-end/mod-lua.md#what-we-know-now) found no new file then, from a replaced `MainMenu.lua`.
- **A save that needs a missing mod doesn't load.** **Load Game** did nothing, and `Lua.log` had an error from `OnLoadConfirmModCompatibility` in the game's `LoadGameMenu.lua`. The save needed a test mod that was no longer installed.

## Method

1. In a test mod, add a `ReplaceUIScript` action with the `LuaContext` `SaveGameMenu` and a criterion with `any="1"` on the three turn styles. In its script, add this after the `include`:

	```lua
	local folder = UI.GetSaveLocationPath(SaveLocations.LOCAL_STORAGE, SaveTypes.SINGLE_PLAYER, SaveLocationOptions.NO_OPTIONS):gsub("Single$", "Sentient Systems/Local")

	function InitializeDirectoryBrowsing()
		g_CurrentDirectoryPath = folder
		g_CurrentDirectorySegments = {}
		g_DontUpdateFileName = false
	end

	local GameNetwork = Network
	Network = setmetatable({
		SaveGame = function(file)
			if not file.Path and file.Location == SaveLocations.LOCAL_STORAGE then
				file.Path = folder .. "/" .. file.Name
			end
			return GameNetwork.SaveGame(file)
		end,
	}, { __index = GameNetwork })
	```

2. Add an in-game UI script with a handler that prints the arguments of `Events.SaveComplete`.
3. Import the load screen's `.lua` and `.xml` with a front-end `ImportFiles` action. Turn the mod on, and restart the game.
4. Host a game with two agents and a turn style, as [human-seat-saves.md](../tuner/human-seat-saves.md#method) says. In the second `SaveGameMenu` state, open the screen with `UIManager:QueuePopup`, set the name, and call `OnActionButton()`. Save the same name again, and call `OnYes()`.
5. Press F5, or call `OnInputActionTriggered(Input.GetActionId("QuickSave"))` in `InGame`. Then call `OnQuickSaveGame()` in `InGameTopOptionsMenu`. List the new files after each.
6. Exit to the main menu. In `Test`, open the load screen with `ContextPtr:LoadNewContext(name, ContextPtr, name)`, pick the save, and call `OnActionButton()`. Print the seats and marks in game.
7. Start an ordinary game with the mod on, and save it. Load each game's save from the other, and check which script runs.
8. Delete the saves and the test mod.

## Results

| Save | Made from | Went to |
| --- | --- | --- |
| New name | The save screen, in the mod's game | `Saves/Sentient Systems/Local/` |
| Same name | The save screen, in the mod's game | The same file |
| New name | The save screen, in an ordinary game | `Saves/Single/` |
| Quicksave | The key's handler, in the mod's game | `Saves/Multi/quick/` |
| Quicksave | The button's handler, in the mod's game | `Saves/Multi/quick/` |
| Second save | The handler for `Events.SaveComplete` | `Saves/Sentient Systems/Local/` |

Date checked: running game on Windows, and the game files, on 2026-12-28.
