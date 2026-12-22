# Agents in human seats

Status: open. In a game hosted with `SERVER_TYPE_STEAM`, two agents in human seats got orders through the tuner, and ended their turns within about 0.25 s after player 0 ended its own. Late in a game, the switches took about 14 s. Deals between human seats work in part.

Whether an agent can play a second human seat with no game client, how its turn ends, and which requests act for it. How to host the game is in [multiplayer.md](multiplayer.md#method).

## Questions

1. Does the turn end stay clean over many late rounds, and with more agents? Does the second end turn in the [method](#method) recover a lost one? It hasn't been needed since it was added.
2. Can the agents end their turns while a person still plays? The native AI played player 0 for the time it wasn't the local player.
3. Can an agent accept a deal with its items? The one accept that went through sent an empty deal.
4. Does a war declaration act for an agent that is the local player? It returned `ok` and did nothing while player 0 was local.
5. Do policies, envoys, and World Congress votes act for an agent?
6. Which parts of player 0's screen change during the switch?

## What we know now

Players 0, 1, and 2 were human, and player 0 was the local player. Confirmed on Windows, 2026-12-22.

- **Orders need no switch.** Moves, founding a city, research, production, and a purchase with gold acted for an agent while player 0 was local. A monument set for each agent stayed in its city's queue over 5 turns.
- **An agent's state reads with no switch.** `SentientSystems_GetState(1)` and `SentientSystems_GetBlockerState(1)` returned with no error. Player 1's seat had gone to the native AI by then.
- **The end turn goes to the local player.** `ACTION_ENDTURN` ends the turn of the player that `Game.GetLocalPlayer()` returns in the UI state. That value changes a frame or more after `SetLocalPlayerAndObserver`, so the end turn has to wait for `Events.LocalPlayerChanged`.
- **Agents can end their turns right after player 0.** With player 0's turn over, a chain in the UI state switched to each agent, ended its turn, and switched back to player 0.

  It took 0.20 to 0.27 s for two agents. The next turn began about 1 s later, with every seat human and no unit moved by the native AI. It worked in 8 of 8 rounds that began with every seat human.
- **A switch makes the player it leaves a computer player.** If that player's turn is still active, the native AI plays it at once. In 0.2 s, it founded player 0's city and moved its warrior.
- **A lost seat comes back on the next turn.** `SetSlotStatus(SlotStatus.SS_TAKEN)`, then `Network.BroadcastPlayerInfo(id)`, made the seat human from the next turn's start. Without the broadcast, the slot read `SS_TAKEN`, and `IsHuman()` stayed false for 13 turns.
- **Late in a game, each switch pauses the game.** On turns 97 to 100 with 12 civs, three switches took about 14 s in total for two agents. The next turn began about 25 s after player 0 ended its own.
- **An agent's end turn can get lost late in a game.** On turn 96, player 2's turn began again after the switch and the end turn, and stayed active until the test ended it by hand. The same request worked then, with a city's production still not chosen.
- **The native AI left the seats alone late in a game.** Cities with nothing to build stayed idle, and a finished tech wasn't replaced. 18 of the 22 units that moved with no order were checked, and all were traders.
- **Switching back at the end of the game turn is too late.** With `GameEvents.OnGameTurnEnded` switching back, the last agent's seat went to the native AI in one round, and stayed local in the next.
- **A deal from player 0 waits for the agent.** `DealManager.HasPendingDeal` read true for it, and no AI answered. The deal screen opened for player 0, the sender.
- **A deal from an agent needs a switch.** Sent while player 0 was local, it never became pending. Sent while the agent was local, it did.
- **An open leader screen blocks the agent's actions.** The core mod refused the purchase and the war until player 0's deal session was closed.

## Method

1. Host the game as [multiplayer.md](multiplayer.md#method) says, with slots 0 to 2 set to `SS_TAKEN`.
2. In `GameCore_Tuner`, share the switch with the UI states:

	```lua
	ExposedMembers.SSProbeSeat = function(id) PlayerManager.SetLocalPlayerAndObserver(id) end
	```

3. In `SentientSystemsCore_UI`, add the chain:

	```lua
	local agents, target = {}, nil
	local function nextSeat()
		target = table.remove(agents, 1)
		ExposedMembers.SSProbeSeat(target or 0)
		if target then return end
		for id = 0, 2 do
			PlayerConfigurations[id]:SetSlotStatus(SlotStatus.SS_TAKEN)
			Network.BroadcastPlayerInfo(id)
		end
	end
	Events.LocalPlayerChanged.Add(function(id)
		if target and id == target then
			UI.RequestAction(ActionTypes.ACTION_ENDTURN, { REASON = "UserForced" })
		end
	end)
	Events.PlayerTurnDeactivated.Add(function(id)
		if target and id == target then
			nextSeat()
		elseif id == 0 and not target then
			agents = { 1, 2 }
			nextSeat()
		end
	end)
	-- Ends a turn that began again after the switch.
	Events.PlayerTurnActivated.Add(function(id)
		if target and id == target then
			UI.RequestAction(ActionTypes.ACTION_ENDTURN, { REASON = "UserForced" })
		end
	end)
	```

4. Give each agent an order, then end player 0's turn. On the next turn, print each seat's `IsHuman()`, `IsTurnActive()`, and unit plots and moves.
5. For deals, call `SetHasMet` for each pair in `GameCore_Tuner`, and send them as [between-held-back-players.md](../actions/diplomacy/between-held-back-players.md#method) does. Read `DealManager.HasPendingDeal(to, from)`.

## Results

Three ways to end the agents' turns, in one game with two agents:

| Way | Rounds | Result |
| --- | --- | --- |
| The chain while player 0's turn was active | 1 | The native AI founded player 0's city and moved its warrior |
| The chain after player 0's turn ended | 8 | Every seat human on the next turn, and no unit moved by the native AI |
| The switch back on `OnGameTurnEnded` | 2 | Player 2 a computer player in the first, and still local in the second |

Between the first 2 and the last 6 rounds of the chain, two more rounds started with a seat that the third way had lost. In the second of them, the native AI played players 0 and 1.

The chain in a game with 12 civs and two agents, [made from a single-player save](human-seat-saves.md#from-a-single-player-save):

| Turns | Result |
| --- | --- |
| 96 | Player 2's end turn lost, and sent again by hand. Every seat human on turn 97 |
| 97 to 100 | Every seat human on each next turn, with the second end turn added and not needed |

The requests in the diplomacy game, on turn 1:

| Request | Local player | Result |
| --- | --- | --- |
| Deals from player 1 to 2 and to 0 | 0 | Not pending |
| Deal from player 0 to 1, giving 60 gold | 0 | Pending, and unanswered for 40 s |
| Player 1's accept of it, with an empty working deal | 0 | No longer pending. `DiplomacyDealEnacted` fired, and no gold moved |
| Deal from player 1 to 2, giving 100 gold | 1 | Pending |
| Player 1's purchase of a scout | 0 | Bought for 60 gold |
| Player 1's war on player 2 | 0 | `ok`, and no war 2 s later |

Date checked: running game on Windows on 2026-12-22.
