# Saves with agents in human seats

Status: confirmed. A game hosted with `SERVER_TYPE_STEAM` loads with its human seats, its marks, and the tuner, when the game mode is `INTERNET` before the load. After single-player defaults, the load turns each agent into a computer player.

A single-player save can become a game with agents in human seats too.

How to load a game with agents in human seats, from the tuner and from the game's own load screen, and how to turn a single-player save into one. How to host the game is in [multiplayer.md](multiplayer.md#method), and how the agents' turns end is in [human-seats.md](human-seats.md).

## Questions

None open.

## What we know now

Confirmed on Windows, 2026-12-22:

- **The game mode before the load decides the seats.** After `GameConfiguration.SetToDefaults(GameModeTypes.INTERNET)`, `Network.LoadGame` with `SERVER_TYPE_STEAM` kept each agent's slot at `SS_TAKEN`. After `SetToDefaults()`, which sets single player, both slots were `SS_COMPUTER`.
- **Lost seats let the native AI play.** Launched with the slots at `SS_COMPUTER`, the game had moved both agents' warriors before you could act. Setting the slots to `SS_TAKEN` again before the launch, with `Network.BroadcastPlayerInfo`, gave the seats back.
- **The marks survive in both modes.** A player configuration value set in `MainMenu` before the host read `true` for each agent in the session, before the launch, and in game.
- **The tuner stays open.** It answered in the session, through the load, and in game.
- **The load stops before the map.** `Network.IsInSession()` turned true, and the map loaded only after `Network.LaunchGame()`, as when the game is hosted.
- **The turn end works after the load.** The chain in [human-seats.md](human-seats.md#method) ended the agents' turns for three rounds after a load. Its handlers don't survive the load, so the test added them again.
- **Autosaves load the same way.** With `AutoSaveFrequency` at 1, the game wrote one for each turn to `Saves\Multi\auto\`. `IsAutosave = true` in the load finds them there.

### From the game's load screen

The screen is `LoadGameMenu.lua` in `<game>\Base\Assets\UI\FrontEnd\`. It lists the saves of the current game mode, and loads with the server type that the screen before it set. The test called the functions that the buttons call. Confirmed on Windows, 2026-12-22:

- **The main menu's Load Game doesn't list the save.** `OnLoadSinglePlayer` sets single-player defaults, so the screen lists only `Saves\Single\`. Its folder list is hidden for saves.
- **The Internet lobby's load closes the tuner.** Its screen lists `Saves\Multi\` and loads with `SERVER_TYPE_INTERNET`. The seats and marks were kept in the staging room, and the tuner came back after `Network.LeaveGame()`.
- **The load screen works with two values changed.** With `INTERNET` defaults and `LuaEvents.MainMenu_SetLoadGameServerType(ServerType.SERVER_TYPE_STEAM)` before it opened, it listed the save and loaded it with the seats, the marks, and the tuner.
- **That load needs a launch too.** `MultiplayerJoinRoomComplete` and `MultiplayerJoinGameComplete`, which open the staging room, didn't fire in the 7 s before the launch.
- **A handler can launch it.** A handler in `MainMenu` called `Network.LaunchGame()` on `Events.FinishedGameplayContentConfigure`, once `Network.IsInSession()` was true. The game reached the map with no tuner call after the click.
- **A lobby of the mod's own can open it.** Its **Load** button set both values, and the save loaded with no tuner call. See [own-lobby.md](../lua/front-end/own-lobby.md#loading-a-save).
- **The pause menu has no load in multiplayer.** `InGameTopOptionsMenu.lua` hides **Load Game** when the game is multiplayer. From game files, 2026-12-22.

### From a single-player save

A single-player save from turn 96, with 12 civs, became a multiplayer save with two agents in human seats. Confirmed on Windows, 2026-12-22:

- **It loads as a hosted game.** After `SetToDefaults(GameModeTypes.INTERNET)`, `Network.LoadGame` with `SaveTypes.SINGLE_PLAYER` and `SERVER_TYPE_STEAM` opened a session. `GameConfiguration.IsAnyMultiplayer()` was true, and the tuner stayed open.
- **The agents need their seats set once.** Player 0's slot was `SS_TAKEN`, and the other 11 were `SS_COMPUTER`. Setting slots 1 and 2 to `SS_TAKEN` before the launch made both players human in game, on turn 96.
- **The native AI didn't play them.** On that first turn, every unit of players 0, 1, and 2 had all its moves.
- **Take every agent's seat before the first launch.** In the multiplayer save, the native AI had already played turn 96 for player 3. Made human after that load, player 3 had no active turn.
- **The multiplayer save keeps the seats.** `Network.SaveGame` with `SaveTypes.NETWORK_MULTIPLAYER` wrote it to `Saves\Multi\`. It loaded with both seats and marks, with no slot set again. The single-player file didn't change.

## Method

1. Host a game as [multiplayer.md](multiplayer.md#method) says, with slots 0 to 2 set to `SS_TAKEN`. Before the host, call `PlayerConfigurations[id]:SetValue("SSP_AGENT", true)` for players 1 and 2.
2. Play three rounds with the chain in [human-seats.md](human-seats.md#method). Give player 1's warrior a move each round and player 2's none, so that a move by the native AI shows.
3. In `InGame`, print each seat's `IsHuman()` and slot status, then save with `Network.SaveGame` and `SaveTypes.NETWORK_MULTIPLAYER`.
4. Call `Events.ExitToMainMenu()`. In `MainMenu`, when `Network.IsInSession()` is false, load the save:

	```lua
	GameConfiguration.SetToDefaults(GameModeTypes.INTERNET)
	Network.LoadGame({
		Name = "<save>", Location = SaveLocations.LOCAL_STORAGE,
		Type = SaveTypes.NETWORK_MULTIPLAYER, FileType = SaveFileTypes.GAME_STATE,
		IsAutosave = false, IsQuicksave = false, Directory = SaveDirectories.DEFAULT,
	}, ServerType.SERVER_TYPE_STEAM)
	```

5. When `Network.IsInSession()` is true, print each slot's status and mark. Then call `Network.LaunchGame()`.
6. In `InGame`, print the seats, the marks, and each unit's plot and moves. Add the chain again, and play three more rounds.
7. To load from the game's screen, run this in `MainMenu` in place of step 4, then pick the save and click **Load Game**:

	```lua
	GameConfiguration.SetToDefaults(GameModeTypes.INTERNET)
	LuaEvents.MainMenu_SetLoadGameServerType(ServerType.SERVER_TYPE_STEAM)
	UIManager:QueuePopup(Controls.LoadGameMenu, PopupPriority.Current)
	```

8. To convert a single-player save, load it with step 4, with `SaveTypes.SINGLE_PLAYER` as the `Type`. In the session, run this in `MainMenu` before the launch, then save as step 3 says:

	```lua
	for id = 1, 2 do
		PlayerConfigurations[id]:SetSlotStatus(SlotStatus.SS_TAKEN)
		PlayerConfigurations[id]:SetValue("SSP_AGENT", true)
		Network.BroadcastPlayerInfo(id)
	end
	```

9. Delete the saves.

## Results

Loads of one game with you and two agents, with every seat human at the save:

| Loaded from | Mode before the load | Server type | Agents' slots in the session | In game |
| --- | --- | --- | --- | --- |
| Tuner, 4 loads | Single player | `SERVER_TYPE_STEAM` | `SS_COMPUTER` | One launched as loaded: computer players. One with the slots set again: human for 3 rounds |
| Tuner, 2 loads | `INTERNET` | `SERVER_TYPE_STEAM` | `SS_TAKEN` | Not launched |
| Tuner, autosave | Single player | `SERVER_TYPE_STEAM` | `SS_COMPUTER` | Slots set again: human for 3 rounds |
| Tuner, autosave | `INTERNET` | `SERVER_TYPE_STEAM` | `SS_TAKEN` | Not launched |
| Load screen | `INTERNET` | `SERVER_TYPE_STEAM` | `SS_TAKEN` | Human for 3 rounds |
| Load screen, launched by the handler | `INTERNET` | `SERVER_TYPE_STEAM` | Not read | Human on the first turn |
| Tuner, single-player save | `INTERNET` | `SERVER_TYPE_STEAM` | `SS_COMPUTER` | Slots set to `SS_TAKEN`: human on the first turn |
| Tuner, the multiplayer save made from it | `INTERNET` | `SERVER_TYPE_STEAM` | `SS_TAKEN` | Human for 5 rounds |
| Internet lobby's load screen | `INTERNET` | `SERVER_TYPE_INTERNET` | `SS_TAKEN` | Not launched, tuner closed |

`GAME_READY` came 21 s after the launch in each load of the early game. The turn 96 game answered about 50 s after the launch.

Date checked: running game on Windows, and the game files, on 2026-12-22.
