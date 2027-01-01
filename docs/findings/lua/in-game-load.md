# Loads from inside a hosted game

Status: confirmed. In a running game on Windows, a hosted load from inside a hosted game ended at the main menu with nothing loaded. A save that the game handed to the main menu loaded from there with no click.

Whether a hosted game can load a save as a hosted game, and how the main menu can finish that load. See the [Lua findings](README.md). How the same load works from the lobby is in [save-screens.md](save-screens.md#the-load-screen).

## Questions

None open.

## What we know now

Confirmed on Windows, 2026-12-29, unless a line says otherwise:

### A load in the game

- **The load is lost.** `Network.LoadGame` with `SERVER_TYPE_STEAM` returned true in the in-game `LoadGameMenu` state. The game then exited to the main menu, and no session opened in the next 28 s.
- **Leaving first changes nothing.** The game's load screen calls `Network.LeaveGame()` before the load. The result was the same with that call and without it.
- **The game does this on purpose.** `net_message_debug.log` had `Transitioning to the main menu for a multiplayer load game.` for each load.
- **No in-game handler can launch the load.** The `LoadGameMenu` state shut down 0.3 s after the call, and the front-end states replaced the in-game ones.

### A load that the main menu finishes

- **A table survives the exit.** `DebugHotloadCache` is a state of the game's own that [stays through an exit](state-list.md#state-list-over-a-session). A save's table, stored there with `LuaEvents.GameDebug_AddValue` in game, was whole when the `Test` state read it at the main menu.
- **The main menu can load it.** With `INTERNET` defaults, `Network.LoadGame` opened a session, and a [launch handler](front-end/own-lobby.md#loading-a-save) started the game.
- **The mod can load it as the menu opens, with no wait.** A handler for `LuaEvents.UpdateFiraxisLiveState` loaded it. The menu fires that event right after it [resets the game's setup](front-end/joining-screen.md#what-we-know-now). `GAME_READY` came 18 s after the click in the load screen.
- **The load needs the online game mode first.** Without `SetToDefaults(GameModeTypes.INTERNET)`, the save loaded as a hosted game, but both agents' seats were computer players, in two of two loads. The marks were still there. With the call, a quicksave and an autosave kept all three human seats.
- **The game is as saved.** A quicksave and an autosave each loaded with the map, the three human seats, the marks, and the turn style of the save. The quicksave was from another game than the one that was running.
- **The autosave played on.** The next round ended, turn 2 began for both agents, and the mod autosaved it.
- **The autosave setting follows.** It was 1 at the main menu, and 900001 in the loaded game, as [the switch](../tuner/autosaves.md#a-switch-for-the-mods-games-only) sets it.
- **An entry from the game's file list works as it is.** The autosave's table came from `LuaEvents.FileListQueryResults`, with its 26 required mods.
- **A read of a missing entry logs an error.** `OnGetValues` in `DebugHotloadCache.lua` calls `UI.DataError` when nothing was stored under the name. From game files.

### A save that can't be opened

- **No session opens.** `Network.IsInSession()` was false right after `Network.LoadGame` with a path that doesn't exist, and the main menu stayed up.
- **The engine keeps the file for the next game.** The next hosted game stayed on the joining screen for more than 20 s, and didn't launch. `net_connection_debug.log` had `Multiplayer Load Game Failed` with the old file's name.
- **`Network.LeaveGame()` clears it.** With that call right after the refused load, the next hosted game started as usual.
- **A refused local load goes back to a fresh main menu.** With `SERVER_TYPE_NONE` and a missing file, `Network.LoadGame` returned true with no session. The menu then loaded again, with the lobby closed and the setup at its defaults. A refused hosted load keeps the setup. Confirmed, 2027-01-01.
- **The game mode stays after a refused load.** The lobby then took the setup for its own, and the next game had `PRIVATE_GAME` false. With `SetToDefaults()` after the refused load, the next game was private.

### The pause menu

- **A script finds the menu only once the game has loaded.** While a context from `AddUserInterfaces` loads, `LookUpControl` returns nil for the stack. `LuaEvents.InGameTopOptionsMenu_Show` works. The menu fires it each time it shows, right before it sets its buttons and sizes the stack.
- **A button of the mod's own works there.** Built from an instance and moved with `AddChildAtIndex`, it had the size of the menu's own buttons, and it was there again after a load.
- **A UI script of the mod's can reach the buttons.** In `SentientSystemsAgents_UI`, `ContextPtr:LookUpControl("/InGame/TopOptionsMenu/MainStack")` returned the stack. Counted from 0, **Load Game** is child 5, after **Save Game**.
- **The game offers a load in single player only.** Its **Load Game** is hidden when `GameConfiguration.IsAnyMultiplayer()` is true, which includes hotseat. In single player, it's on during your turn, with no check for a connection. From game files.
- **The game hides its own button again.** `SetupButtons` hides **Load Game** in every multiplayer game. It runs each time the menu shows, and when a turn begins or ends with the menu open. From game files.
- **The expansions replace the menu's script.** So do the Civ Royale and Pirates scenarios. From game files.
- **Save Game stays on in a hosted game.** `CanLocalPlayerSaveGame` checks for your turn only when the game isn't a network game. From game files.

## Method

1. Open the lobby, and set the turn style and two agent seats. Call `LuaEvents.SentientSystemsAgents_HostGame()` to host and launch it.
2. Found a city, and quicksave with `OnQuickSaveGame()` in `InGameTopOptionsMenu`. That state's `ContextPtr:GetID()` is `TopOptionsMenu`, so a check of the state's name against the list fails.
3. In `LoadGameMenu`, add a handler that calls `Network.LaunchGame()`, as [own-lobby.md](front-end/own-lobby.md#method) says. Call `Network.LeaveGame()`, then load the quicksave with its `Path` and `SERVER_TYPE_STEAM`. Print `Network.IsInSession()` in handlers for the network events.
4. Host again, and repeat step 3 without `Network.LeaveGame()`. Read `net_message_debug.log` after each.
5. Host again. In `LoadGameMenu`, store the save and exit:

	```lua
	LuaEvents.GameDebug_AddValue("SSP_Load", "file", file)
	Events.ExitToMainMenu()
	```

6. In `Test`, add the launch handler and load the save:

	```lua
	local file
	local function Take(name, values)
		if name == "SSP_Load" then file = values.file end
	end
	LuaEvents.GameDebug_Return.Add(Take)
	LuaEvents.GameDebug_GetValues("SSP_Load")
	LuaEvents.GameDebug_Return.Remove(Take)
	GameConfiguration.SetToDefaults(GameModeTypes.INTERNET)
	Network.LoadGame(file, ServerType.SERVER_TYPE_STEAM)
	```

7. Print the seats, the marks, the turn style, and the autosave setting in game. Repeat steps 5 and 6 with an autosave from `UI.QuerySaveGameList`, then end the round with the chain in [human-seats.md](../tuner/human-seats.md#method).
8. In a hosted game, call `LuaEvents.SentientSystemsAgents_LoadGame` with a table whose `Path` doesn't exist. At the main menu, start a game from the lobby, and read `net_connection_debug.log`. Repeat without the mod's `Network.LeaveGame()`.
9. Delete the saves.

## Results

| Save | Loaded from | `Network.LeaveGame()` first | Result |
| --- | --- | --- | --- |
| Quicksave | In game | Yes | Main menu, nothing loaded |
| Quicksave | In game | No | Main menu, nothing loaded |
| Quicksave | Main menu, handed over | No | Turn 1, seats, marks, and turn style as saved |
| Autosave | Main menu, handed over | No | Turn 1, seats, marks, and turn style as saved, then turn 2 |
| Quicksave | Main menu, handed over by the mod's scripts | Yes, by the load screen | Turn 1, city, seats, and marks as saved |
| Quicksave and autosave | Main menu, from the mod's button | Yes, by the load screen | Turn 1, seats and marks as saved |
| No such file | Main menu, handed over by the mod's scripts | No | Main menu, and the next game starts, private |

The main menu's states answered about 3 s after the exit. `GAME_READY` came about 15 s after each load from there.

Date checked: running game on Windows, and the game files, on 2026-12-29.
