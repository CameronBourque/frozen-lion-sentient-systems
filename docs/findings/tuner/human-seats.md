# Agents in human seats

Status: open. In a game hosted with `SERVER_TYPE_STEAM`, two agents in human seats got orders through the tuner, and ended their turns within about 0.25 s after player 0 ended its own. Late in a game, that took about 14 s.

Deals between human seats are in [between-human-seats.md](../actions/diplomacy/between-human-seats.md), an agent's wars and peace in [human-seat-wars.md](../actions/diplomacy/human-seat-wars.md), and AI requests to an agent in [human-seat-requests.md](../actions/diplomacy/human-seat-requests.md). An agent's policies, government, envoys, and World Congress votes are in [human-seat-choices.md](../actions/human-seat-choices.md).

What the core mod reads for an agent while you're the local player is in [agent-reads.md](agent-reads.md).

What happens when you end your turn before an agent, or after it, is in [early-turn-end.md](turns/early-turn-end.md).

What you see of an agent during the round is in [your-screen.md](your-screen.md), and during the switch in [your-screen-switch.md](your-screen-switch.md).

Whether an agent can play a second human seat with no game client, how its turn ends, and which requests act for it. How to host the game is in [multiplayer.md](multiplayer.md#method).

## Questions

1. What else holds a round when the agents end their turns? The late-game questions are in [late-turn-ends.md](turns/late-turn-ends.md#questions).

## What we know now

Players 0, 1, and 2 were human, and player 0 was the local player. Confirmed on Windows, 2026-12-22.

- **Orders need no switch.** Moves, founding a city, research, production, and a purchase with gold acted for an agent while player 0 was local. A monument set for each agent stayed in its city's queue over 5 turns.
- **A concert needs a switch, and a move leaves the agent's visibility stale.** See [agent-reads.md](agent-reads.md#visibility).
- **An agent's state reads with no switch.** `SentientSystems_GetState(1)` and `SentientSystems_GetBlockerState(1)` returned with no error. Player 1's seat had gone to the native AI by then.
- **The end turn goes to the local player.** `ACTION_ENDTURN` ends the turn of the player that `Game.GetLocalPlayer()` returns in the UI state. That value changes a frame or more after `SetLocalPlayerAndObserver`, so the end turn has to wait for `Events.LocalPlayerChanged`.
- **Agents can end their turns right after player 0.** With player 0's turn over, a chain in the UI state switched to each agent, ended its turn, and switched back to player 0.

  It took 0.20 to 0.27 s for two agents. The next turn began about 1 s later, with every seat human and no unit moved by the native AI. It worked in 8 of 8 rounds that began with every seat human.
- **A switch makes the player it leaves a computer player.** If that player's turn is still active, the native AI plays it at once. In 0.2 s, it founded player 0's city and moved its warrior.
- **A slot set back at once keeps the seat.** With `SS_TAKEN` and `Network.BroadcastPlayerInfo` for the player a switch left, sent on `Events.LocalPlayerChanged`, all three seats stayed human and lost no turn in two rounds.
- **The slot can be set back in the switch call itself.** `GameCore_Tuner` has no `SetSlotStatus` and no `Network`, but it can call a UI function shared through `ExposedMembers`. That is the one-call switch in the [method](#method).

  The UI state read `SS_TAKEN` for player 0 about 5 s before `Events.LocalPlayerChanged`. A deal sent to player 0 on that event stayed pending, with no answer from the native AI.

  It switched away from an active turn during player 0's turn five times. Every seat stayed human, and no unit of players 0 and 1 moved.
- **The agent players mod's own scripts can make the one-call switch.** `SentientSystems_SwitchSeat` called the mod's gameplay script from its UI state, then set the slots back.

  In 7 switches during player 0's active turn, one of them from agent to agent, every seat stayed human and no unit of the three moved.

  A round then ended through it. Player 0's end turn and each agent's held end turn went out, and turn 2 began 1.4 s after player 0's turn ended, with every seat human. Confirmed, 2026-12-29, on turns 1 and 2 of a new game with DeDesync on.
- **The agent players mod ends the agents' turns by itself.** In new hosted games of the installed mod, 15 simultaneous rounds, 15 one at a time, and 15 dynamic ones ended with every seat human. In the 30 where it was checked, no agent got two turn signals for one turn.

  In 8 of the dynamic rounds, player 1 was at war with player 0. Either side ended first, and only the mod switched.

  An agent was defeated before its switch once, and as the local player twice. Each round ended in player 0's seat. Confirmed, 2026-12-29, on turns 1 to 14, with a script giving the end turns.
- **A turn that begins again then holds the round.** Player 2's turn began again after it ended. With its slot human, no native AI finished it, and the round waited for a second end turn.
- **A lost seat comes back on the next turn.** `SetSlotStatus(SlotStatus.SS_TAKEN)`, then `Network.BroadcastPlayerInfo(id)`, made the seat human from the next turn's start. Without the broadcast, the slot read `SS_TAKEN`, and `IsHuman()` stayed false for 13 turns.
- **Late in a game, the turn ends pause the game for longer.** The times, and the turns that begin again, are in [late-turn-ends.md](turns/late-turn-ends.md#what-we-know-now).
- **Switching back at the end of the game turn is too late.** With `GameEvents.OnGameTurnEnded` switching back, the last agent's seat went to the native AI in one round, and stayed local in the next.
- **A defeat during an agent's switch leaves you in its seat.** Player 1 was defeated on turn 31, while a chain that waits for `Events.PlayerTurnDeactivated` had it as the local player. The chain never switched back.

  The screen stayed on player 1's view, with no units. Player 0 became a computer player, and the native AI played it to turn 118, when the test ended. Confirmed, one game, 2026-12-23.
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
		-- Goes back to an agent whose turn began again after it ended.
		if id == 0 and not target and not Players[0]:IsTurnActive() then
			for agent = 1, 2 do
				if Players[agent]:IsTurnActive() then table.insert(agents, agent) end
			end
			if #agents > 0 then nextSeat() end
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
6. To set the slot back in the switch call, share this from `SentientSystemsCore_UI`:

	```lua
	ExposedMembers.SSProbeReseat = function(to)
		for id = 0, 2 do
			if id ~= to then
				PlayerConfigurations[id]:SetSlotStatus(SlotStatus.SS_TAKEN)
				Network.BroadcastPlayerInfo(id)
			end
		end
	end
	```

	Then switch from `GameCore_Tuner`:

	```lua
	PlayerManager.SetLocalPlayerAndObserver(1)
	ExposedMembers.SSProbeReseat(1)
	```

## Results

Three ways to end the agents' turns, in one game with two agents:

| Way | Rounds | Result |
| --- | --- | --- |
| The chain while player 0's turn was active | 1 | The native AI founded player 0's city and moved its warrior |
| The chain after player 0's turn ended | 8 | Every seat human on the next turn, and no unit moved by the native AI |
| The switch back on `OnGameTurnEnded` | 2 | Player 2 a computer player in the first, and still local in the second |

Between the first 2 and the last 6 rounds of the chain, two more rounds started with a seat that the third way had lost. In the second of them, the native AI played players 0 and 1.

The requests in the diplomacy game, on turn 1:

| Request | Local player | Result |
| --- | --- | --- |
| Deals from player 1 to 2 and to 0 | 0 | Not pending |
| Deal from player 0 to 1, giving 60 gold | 0 | Pending, and unanswered for 40 s |
| Player 1's accept of it, with an empty working deal | 0 | No longer pending. `DiplomacyDealEnacted` fired, and no gold moved |
| Deal from player 1 to 2, giving 100 gold | 1 | Pending |
| Player 1's purchase of a scout | 0 | Bought for 60 gold |
| Player 1's war on player 2 | 0 | `ok`, and no war 2 s later |

Date checked: running game on Windows on 2026-12-22, and the mod's own switch on 2026-12-29.
