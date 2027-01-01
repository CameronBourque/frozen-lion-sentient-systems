# Human seats in a local game

Status: open. In a single-player game started with no 2K account, the mod gave two agents and you human seats, with the tuner open. It held through full rounds and reloads, early and late in a game.

Whether agents can play human seats in a game that needs no connection. A hosted game needs the 2K account, as [multiplayer.md](multiplayer.md#hosted-from-the-tuner-with-two-humans) says. How agents play and end their turns in a hosted game is in [human-seats.md](human-seats.md).

## Questions

1. Can a second person play one of the human seats?

## What we know now

Confirmed on Windows, 2026-12-22, with the 2K account signed out:

- **The game starts with one human.** `Network.HostGame(ServerType.SERVER_TYPE_NONE)` started a single-player game. Player 0 was `SS_TAKEN`, and the other players were `SS_COMPUTER`, even with their slots set to `SS_TAKEN` before the host.
- **Two calls make a seat human in game.** `SetSlotStatus(SlotStatus.SS_TAKEN)`, then `Network.BroadcastPlayerInfo(id)`, ran in a UI state on turn 1. `Players[id]:IsHuman()` in `GameCore_Tuner` was then true for players 0 to 2.
- **The tuner stays open.** `GameConfiguration.IsAnyMultiplayer()` is false.
- **Humans play one at a time.** Player 1's turn began when player 0's ended, and player 2's when player 1's ended. The game's own setting doesn't change that, but [the mod's data](turns/turn-style-data.md) does.
- **The native AI leaves the seats alone.** Player 1's turn stayed active for 14 s, until the test ended it, and its units didn't move. Player 3, a computer player, founded its city.
- **An agent's order needs no switch.** `FOUND_CITY` acted for players 1 and 2 on their own turns, while player 0 was the local player.
- **An agent's turn end needs a switch.** The one-call switch in [human-seats.md](human-seats.md#method), then `ACTION_ENDTURN`, ended each agent's turn. Turn 2 began for player 0 with every seat still human.
- **A mod can set the seats.** A UI script on `Events.LoadScreenClose` set the seats from marks saved in the player configurations. No call came from the tuner.
- **A load drops the seats, and the marks survive.** After a save and a load, players 1 and 2 were `SS_COMPUTER`, with their marks. The same script set the seats again, and player 1's turn then waited.
- **Without the calls, the native AI plays the agents.** In a game where the script wasn't loaded, it founded both agents' cities on turn 1.
- **Deals and AI requests differ from a hosted game.** See [local-game-deals.md](../actions/diplomacy/local-game-deals.md) and [local-game-wars.md](../actions/diplomacy/local-game-wars.md).
- **Late in a game, the turn ends pause it as long as a hosted one.** The times are in [late-turn-ends.md](turns/late-turn-ends.md#in-a-local-game).
- **The fixes for your screen work, with two gaps.** The gaps, and a crash and a freeze in the games with the fixes, are in [local-screen.md](local-screen.md).
- **You can save and load only on your turn.** While an agent's turn is active, the pause menu disables **Save**, **Quick Save**, **Load**, and **Retire**. They came back on your turn. The checks are in `LocalPlayerActionSupport.lua`.
- **A hosted game's save loads as a local game.** Loaded with `SERVER_TYPE_NONE`, it reached turn 105 with the tuner open, and `IsAnyMultiplayer()` was false. Confirmed, 2026-12-23.
- **The tuner is closed at the Continue Game button.** Port 4318 doesn't listen until the click. [auto-start.md](../lua/front-end/auto-start.md) says how to skip it. Confirmed, 2026-12-23.
- **Other server types don't replace it.** With the network connected on 2026-12-22, the game refused to host with `SERVER_TYPE_STEAM`, `SERVER_TYPE_STEAM_DEDICATED`, and `SERVER_TYPE_LAN`. `SERVER_TYPE_HOTSEAT` hosted and closed the tuner.

	On 2026-12-31, from a setup with `INTERNET` defaults, `SERVER_TYPE_LAN` did open a session. It wasn't launched.

### From a hosted game's setup

Confirmed on Windows, 2026-12-31, with Steam online and simultaneous turns:

- **`SetGameMode` keeps the setup.** After `GameConfiguration.SetGameMode(GameModeTypes.SINGLEPLAYER)`, an `INTERNET` setup still had its map, seeds, speed, city-states, leaders, difficulties, slots, marks, names, and turn style. `SERVER_TYPE_NONE` then started it as a single-player game.
- **A refused host changes nothing in the setup.** With Steam in offline mode, `Network.HostGame` with `SERVER_TYPE_STEAM` returned 4. The map, seed, leaders, slots, and marks were the same right after it, 3 s later, and after `Network.LeaveGame()`. Confirmed, 2027-01-01.
- **The mod's lobby starts and loads local games offline.** With Steam in offline mode, **Start Game** and **Load Game** brought two agents into human seats. One round ended with dynamic turns, and one with sequential turns. Confirmed, 2027-01-01.
- **A save goes on as either kind.** A local game's save loaded as a hosted game with Steam online, and that game's save then loaded as a local one. Both agents stayed human. For the second load, a script stood in for the refused host. Confirmed, 2027-01-01.
- **The first slot with `SS_TAKEN` is yours.** With players 1 and 2 taken and player 0 `SS_COMPUTER`, you were player 1, and the native AI founded player 0's city. With player 0 taken too, you were player 0.
- **The mod can set the seats as its UI script loads.** In a new game and after a load, both agents were human in `GameCore_Tuner` on the first turn, and their units hadn't moved.
- **`LoadScreenClose` is early enough in a new game.** The agents' units hadn't moved there either. Player 3, a native AI, had its turn first and moved.
- **After a load, the agents' turns are active before the seats are set.** They were active as computer players while the UI script loaded.
- **`IsHuman()` in the UI state lags.** It was still false for the agents at `LoadScreenClose`, after their slots were `SS_TAKEN`.
- **The other seats keep their names.** [player-names.md](player-names.md#in-a-single-player-game) has what each seat keeps.

## Method

1. Start Civ VI with the network disconnected. Check that `Network.IsInternetLobbyServiceAvailable()` is false in `MainMenu`.
2. In `MainMenu`, run the calls in [game-setup.md](../lua/front-end/game-setup.md#what-we-know-now), with `GameConfiguration.SetToDefaults()` first. Leave out the host.
3. Mark the agents with `PlayerConfigurations[id]:SetValue("SSP_AGENT", true)`, and each other human seat with a value of its own. Call `Network.HostGame(ServerType.SERVER_TYPE_NONE)`.
4. In a UI script of the test mod, set the seats:

	```lua
	Events.LoadScreenClose.Add(function()
		if GameConfiguration.IsAnyMultiplayer() then return end
		for _, id in ipairs(PlayerManager.GetAliveMajorIDs()) do
			local config = PlayerConfigurations[id]
			if config:GetValue("SSP_AGENT") == true or config:GetValue("SSP_HUMAN") == true then
				config:SetSlotStatus(SlotStatus.SS_TAKEN)
				Network.BroadcastPlayerInfo(id)
			end
		end
	end)
	```

5. End player 0's turn. For each agent, wait until its turn is active, found its city, and switch to it. End its turn on `Events.LocalPlayerChanged`, and switch back to player 0.
6. On turn 2, print each seat's `IsHuman()`, `IsTurnActive()`, and unit plots and moves.
7. Save with `SaveTypes.SINGLE_PLAYER`, exit to the main menu, and load with `Network.LoadGame` and `SERVER_TYPE_NONE`. Print the seats, and end player 0's turn.
8. For a hosted game's setup, run the calls of step 2 with `SetToDefaults(GameModeTypes.INTERNET)`. Set each seat's leader and difficulty, `SS_TAKEN` and `NICK_NAME` for players 1 and 2, and the marks and turn style of the lobby. Print them, call `SetGameMode`, and print them again.
9. Host with `SERVER_TYPE_NONE`, once with player 0 left as it is and once with it `SS_TAKEN`. Set the seats at the top level of a UI script, and in another game on `LoadScreenClose`. At each moment, print the seats, units, and names. Save, and load as step 7 says.

10. Put Steam in offline mode, and start Civ VI. Print the setup, host with `SERVER_TYPE_STEAM`, and print it again. Then start and load games from the mod's lobby.

## Results

| Game | Seats set by | Agents' seats on turn 1 | After the round | After a load |
| --- | --- | --- | --- | --- |
| 1 | Tuner | Human | Human | Computer, then human after the calls |
| 2 | Nothing, because the script wasn't loaded | Computer | Not tested | Not tested |
| 3 | The mod's script | Human | Human | Human, set again by the script |

The games from a hosted game's setup, 2026-12-31:

| Player 0's slot | Seats set at | Local player | Agents' units on turn 1 |
| --- | --- | --- | --- |
| `SS_COMPUTER` | Script load | 1 | Not moved |
| `SS_TAKEN` | Script load | 0 | Not moved |
| `SS_TAKEN` | `LoadScreenClose` | 0 | Not moved |
| `SS_TAKEN`, loaded from a save | Script load | 0 | Not moved |

With the agent players mod's own code at script load, the seats were human on turn 1 with simultaneous and with sequential turns, and after a load on turn 4. Simultaneous rounds ran from turn 1 to 5, and one sequential round ended.

In games 1 and 3, each agent's turn ended within 0.25 s of the end turn request.

Date checked: running game on Windows on 2026-12-22, 2026-12-31, and 2027-01-01.
