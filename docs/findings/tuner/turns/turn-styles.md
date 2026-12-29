# Turn styles

Status: open. A hosted game runs simultaneous, dynamic, and one at a time, with no DLL. With the game's own setting, a local game runs only one at a time. No second person has played from the keyboard.

Which turn styles each kind of game runs with the game's own setting, and what a switch to a second person's seat shows. The mod's data can give a local game [every style](turn-style-data.md). How to host a game is in [human-seats.md](../human-seats.md), and how to start a local game is in [local-human-seats.md](../local-human-seats.md).

## Questions

1. Can a second person play a whole turn with the mouse and keyboard after the switch? The test gave the orders from a script.
2. Does `TURNPHASE_DYNAMIC` hold when it is set at a load, as `TURNPHASE_SINGLEPLAYER` does?
3. What kept the turn end event from the chain in two games? See [the results](#results).

## What we know now

Players 0, 1, and 2 were human, player 0 was you, and scripts played every seat. Confirmed on Windows, 2026-12-26, on turns 1 to 12, with no DLL mod loaded.

| Turn style | Hosted game | Local game |
| --- | --- | --- |
| Simultaneous | Yes, by default | Not with the setting. [The mod's data](turn-style-data.md#simultaneous-in-a-local-game) does it |
| Dynamic | Yes, with `TURNPHASE_DYNAMIC` | Not with the setting. [The mod's data](turn-style-data.md#dynamic-in-a-local-game) does it |
| One at a time | Yes, in two ways | Yes, always |

### Dynamic

- **At peace, every human turn is active together.**
- **A war changes the order from the next turn.** Agent 1 declared war on player 0 on turn 2, and both turns stayed active until that turn ended.
- **Players at war play one at a time.** On turn 3, players 0 and 2 were active, and agent 1 wasn't.
- **The waiting player also waits for players it isn't at war with.** Agent 1's turn began after agent 2's ended, not when player 0's did. It happened on both turns with that one war.
- **With both agents at war with you, all three play one at a time.** The order was 0, 1, 2, though the agents were at peace with each other.
- **The game refuses a waiting player's move.** The core mod returned "The game won't start that move."

### One at a time in a hosted game

- **The game can do it.** `TURNPHASE_SINGLEPLAYER`, set after `Network.HostGame` and before `Network.LaunchGame`, held in game. One human turn was active at a time, in slot order, and `IsAnyMultiplayer()` was true.
- **Set before the host, it is lost.** The game had `TURNPHASE_SIMULTANEOUS` after the host.
- **A load loses it too.** A save from a one at a time game loaded as simultaneous. Set again between the load and the launch, it held.
- **The bridge can also do it, with simultaneous turns.** A chain made each player local in turn, gave its orders, ended its turn, and moved on. Orders given that way made no ended turn active again.
- **The bridge's way can change during a game.** The chain went from one at a time to simultaneous on turn 5, and back on turn 8. The game's own setting can't change after the start.
- **Only the game's way refuses a waiting player's orders.** With the chain, all three turns are active, so the bridge has to hold the orders.
- **A deal waits for its receiver's turn.** Player 0 sent 20 gold to player 1, who accepted it on its own turn. Player 1 sent 7 gold back, and player 0 accepted it on the next turn.
- **An AI's request doesn't stop the round.** Player 3 sent a delegation and a warning to all three seats. The agents' requests became notifications, and the sessions closed.

### A second person

- **The switch shows the other seat's own view.** The screen had player 1's city, explored map, yields, and end turn button. A selected warrior of player 1 showed its action panel.
- **Your view comes back on your next turn.** Neither seat went to the native AI.
- **Nothing covers the screen between two people.** The view changes at once, with no pass screen as in hotseat.

### Simultaneous in a local game

- **The setting has no effect.** `TURN_PHASE_TYPE` read `TURNPHASE_SIMULTANEOUS` in game, and each human's turn began only when the one before ended. `IsAnyMultiplayer()` was false.
- **A stopped round is still possible there.** [An AI's deal](../../actions/diplomacy/local-game-wars.md#an-ais-deal-while-the-ais-play) works as before.

## Method

1. Turn off the mods that bring a DLL, and restart the game. Check that the process has only `GameCore_XP2_FinalRelease.dll`.
2. Host a game with slots 0 to 2 set to `SS_TAKEN`. For dynamic, set the turn style before the host:

	```lua
	GameConfiguration.SetValue("TURN_PHASE_TYPE", DB.MakeHash("TURNPHASE_DYNAMIC"))
	```

3. For one at a time, run this in `MainMenu` when `Network.IsInSession()` is true, after a host or a load:

	```lua
	GameConfiguration.SetValue("TURN_PHASE_TYPE", DB.MakeHash("TURNPHASE_SINGLEPLAYER"))
	Network.BroadcastGameConfig()
	Network.LaunchGame()
	```

4. In game, print `TURN_PHASE_TYPE`, and each player's `IsHuman()` and `IsTurnActive()`.
5. Add a chain on `Events.PlayerTurnDeactivated` that makes the next seat local with the one-call switch in [human-seats.md](../human-seats.md#method). On each seat's turn, move a unit, then end the turn.
6. For dynamic, declare war from an agent's seat, and print the active turns after each turn end.
7. For the second person, take a picture of the screen on player 1's turn and on your next turn.
8. For a local game, host with `SERVER_TYPE_NONE`, set the style before and after the host, and make the seats human as [local-human-seats.md](../local-human-seats.md#method) says.

## Results

| Game | `TURN_PHASE_TYPE` in game | Order | Rounds with one script |
| --- | --- | --- | --- |
| Hosted, dynamic | -1699498419 | Together at peace, one at a time at war | Turns 1 to 5 |
| Hosted, simultaneous, loaded | -1700022593 | One at a time, by the chain | 8 of 8 |
| Hosted, one at a time, loaded | 709171261 | One at a time, by the game | 8 of 8 |
| Local, simultaneous | -1700022593 | One at a time, by the game | 3 of 3 |

In the two loaded games, the next seat was local about 0.04 s after a turn ended, and every seat stayed human.

In two earlier games, a turn ended and the chain never got `Events.PlayerTurnDeactivated`, so the round stopped. `IsTurnActive()` was false for that player. Several test scripts had been loaded over each other in both games. The cause wasn't checked.

In one of those games, three units stood two tiles from the plot last recorded for them. The script recorded the plot about 0.4 s after the order, so the move may not have finished. The loaded games had no such case.

Date checked: running game on Windows on 2026-12-26.
