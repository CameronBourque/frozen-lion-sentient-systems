# Saves with agents in human seats

Status: open. A game hosted with `SERVER_TYPE_STEAM` loads from the tuner with the tuner open. The load turns each agent's seat into a computer player, and setting the slot again before the launch gives the seat back.

How to load a game with agents in human seats, and what of the seats and marks the load keeps. How to host the game is in [multiplayer.md](multiplayer.md#method), and how the agents' turns end is in [human-seats.md](human-seats.md).

## Questions

1. Does the save load from the game's own load screen with the seats, the marks, and the tuner?

## What we know now

Confirmed on Windows, 2026-12-22:

- **The tuner stays open.** `Network.LoadGame` in `MainMenu` with `SERVER_TYPE_STEAM` returned true, and the tuner answered in the session, through the load, and in game.
- **The load stops before the map.** `Network.IsInSession()` turned true, and the map loaded only after `Network.LaunchGame()`, as when the game is hosted.
- **The load loses the agents' seats.** Every seat was human at the save. In the session after the load, player 0's slot was `SS_TAKEN`, and both agents' slots were `SS_COMPUTER`.
- **A launch without the seats lets the native AI play.** When you could act, `IsHuman()` was false for both agents, and their warriors had moved and had no moves left.
- **The marks survive.** A player configuration value set in `MainMenu` before the host read `true` for each agent in the session, before the launch, and in game. It read `nil` in the menu before the load.
- **Setting the slots before the launch keeps the seats.** For each marked player, the test called `SetSlotStatus(SlotStatus.SS_TAKEN)` and `Network.BroadcastPlayerInfo`. In game, every seat was human and active, and each unit had the plot and moves it had at the save.
- **The turn end works after the load.** The chain in [human-seats.md](human-seats.md#method) ended the agents' turns for three rounds after each load. Its handlers don't survive the load, so the test added them again.
- **Autosaves load the same way.** With `AutoSaveFrequency` at 1, the game wrote one for each turn to `Saves\Multi\auto\`. `IsAutosave = true` in the load finds them there.

## Method

1. Host a game as [multiplayer.md](multiplayer.md#method) says, with slots 0 to 2 set to `SS_TAKEN`. Before the host, call `PlayerConfigurations[id]:SetValue("SSP_AGENT", true)` for players 1 and 2.
2. Play three rounds with the chain in [human-seats.md](human-seats.md#method). Give player 1's warrior a move each round and player 2's none, so that a move by the native AI shows.
3. In `InGame`, print each seat's `IsHuman()` and slot status, then save with `Network.SaveGame` and `SaveTypes.NETWORK_MULTIPLAYER`.
4. Call `Events.ExitToMainMenu()`. In `MainMenu`, when `Network.IsInSession()` is false, load the save:

	```lua
	GameConfiguration.SetToDefaults()
	Network.LoadGame({
		Name = "<save>", Location = SaveLocations.LOCAL_STORAGE,
		Type = SaveTypes.NETWORK_MULTIPLAYER, FileType = SaveFileTypes.GAME_STATE,
		IsAutosave = false, IsQuicksave = false, Directory = SaveDirectories.DEFAULT,
	}, ServerType.SERVER_TYPE_STEAM)
	```

5. When `Network.IsInSession()` is true, set the marked slots, then launch:

	```lua
	for _, id in ipairs(GameConfiguration.GetParticipatingPlayerIDs()) do
		if PlayerConfigurations[id]:GetValue("SSP_AGENT") == true then
			PlayerConfigurations[id]:SetSlotStatus(SlotStatus.SS_TAKEN)
			Network.BroadcastPlayerInfo(id)
		end
	end
	Automation.SetAutoStartEnabled(true)
	Network.LaunchGame()
	```

6. In `InGame`, print the seats, the marks, and each unit's plot and moves. Add the chain again, and play three more rounds.

## Results

Loads of one game with you and two agents:

| Save | Slots set before the launch | Agents' seats in game | Rounds after |
| --- | --- | --- | --- |
| Manual, turn 4 | No | Computer players, moved by the native AI | None played |
| Manual, turn 4 | Yes | Human, marked, and active | 3, every seat human on each next turn |
| Autosave, turn 6 | Yes | Human, marked, and active | 3, every seat human on each next turn |

`GAME_READY` came 21 s after the launch in each load.

Date checked: running game on Windows on 2026-12-22.
