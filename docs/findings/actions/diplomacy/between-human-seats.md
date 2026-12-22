# Deals between human seats

Status: open. In a running game with Gathering Storm, an agent in a human seat accepted and refused a deal from you after your turn, and you accepted a deal from an agent during your turn. An agent's deal waits for you only when your slot is set back to human before the send.

How a deal between you and an agent in a human seat is sent, accepted, and refused, and when in the turn each one acts. How the game is hosted and how the agents' turns end is in [tuner/human-seats.md](../../tuner/human-seats.md).

## Questions

1. Did the open leader screen cause the freeze after the switch during your turn? The later switches ran with it closed and your turn over, and none froze.
2. Does an agent's refusal of another agent's deal work the same way as its refusal of yours?

## What we know now

Players 0, 1, and 2 were human, and you were player 0. Confirmed on Windows, 2026-12-22.

### From you to an agent

- **The deal waits for the agent.** `DealManager.HasPendingDeal(1, 0)` stayed true after `CloseSession` closed your leader screen, and after your turn ended.
- **The agent can't read it while you're the local player.** Its incoming working deal had no items, so `SentientSystems_RespondToDeal` found no deal.
- **`DealManager.ViewPendingDeal(agent, 0)` loads it, once the agent is the local player.** It opened the session again and filled the incoming working deal. `SentientSystems_GetProposedDeal` then found the deal.
- **`ViewPendingDeal` uses up the pending deal.** Called while you were the local player, it returned true, gave the agent no items, and left nothing pending.
- **`SentientSystems_RespondToDeal` answers it.** Accepting moved the gold and refusing moved none. Each one closed the session, and your seat stayed human.
- **Switching during your turn loses the turn.** The native AI took your seat, and your turn was over within about 5 s. The game froze on the switch back to you, and crashed minutes later. Your leader screen was open during both switches.

### From an agent to you

- **An agent sends only as the local player.** Sent while you were the local player, its deal opened a session with no deal in it, both during your turn and after it.
- **A switch sets your slot to `SS_COMPUTER`.** Your native AI then answers a deal sent to you with `AI_ACCEPT_DEAL`, during your turn or after it. `IsHuman()` on the player still read true, and on the player configuration it read false.
- **Your slot set back before the send makes the deal wait.** After the switch, `SetSlotStatus(SlotStatus.SS_TAKEN)` and `Network.BroadcastPlayerInfo(0)` fired `Events.PlayerInfoChanged` within about 1 s. A deal sent after that event stayed pending, with no answer from the native AI.
- **The send has to wait for that event.** Sent in the same call as the broadcast, the deal still got `AI_ACCEPT_DEAL`.
- **You get a notification, and answer the deal.** `NOTIFICATION_DIPLOMACY_SESSION` said that Poundmaker had proposed a deal, and no screen opened. `ViewPendingDeal(0, 1)` opened the leader screen, and `SentientSystems_RespondToDeal(0, 1, true)` moved the gold.
- **The deal works by hand too.** A click on the notification opened a second deal, and accepting it on the leader screen made the deal.
- **The short switch kept your turn.** Your turn stayed active in each one. In the two where they were compared, none of your 195 units moved. The switch back took about 5 s on turn 99.
- **You can refuse a pending deal.** `SentientSystems_RespondToDeal(0, 1, false)` refused a deal from player 1's native AI, after `ViewPendingDeal(0, 1)`.

### Between two agents

- **A deal waits when the receiver still has its seat.** Player 2 viewed and accepted a deal from player 1, and the gold moved.
- **The native AI answers for an agent that a switch left.** Player 2's deal to player 1, sent after player 1's turn, got `AI_ACCEPT_DEAL`.
- **The leader screen opens for you.** `DiplomacyActionView` was open while an agent sent or viewed a deal as the local player.
- **An open session begins the sender's turn again.** Player 1 ended its turn with its session open, and `PlayerTurnActivated` fired for it again. The next switch then lost its seat.

### Old items in the working deal

`SentientSystems_GetProposedDeal` can report a deal that nobody sent. The incoming working deal keeps the items of the last deal, so an empty session from the same player reads as a proposal of those items. Confirmed on Windows, 2026-12-22.

## Method

1. Load a save with agents in human seats, as [human-seat-saves.md](../../tuner/human-seat-saves.md#method) says. All the players must have met.
2. In `SentientSystemsCore_UI`, log the events that [between-held-back-players.md](between-held-back-players.md#method) lists, and `Events.LocalPlayerChanged`.
3. Send a deal from player 0 to each agent, as that method does. Close each session, and check `DealManager.HasPendingDeal`.
4. End player 0's turn. In `GameCore_Tuner`, switch to player 1 with `PlayerManager.SetLocalPlayerAndObserver(1)`.
5. After `Events.LocalPlayerChanged`, run this in `SentientSystemsCore_UI`, then read each player's gold:

	```lua
	DealManager.ViewPendingDeal(1, 0)
	print(SentientSystems_RespondToDeal(1, 0, true))
	```

6. Close every session before you end an agent's turn. After the last agent, switch back to player 0 and set the seats again, as [tuner/human-seats.md](../../tuner/human-seats.md#method) does.
7. To send a deal from player 1 to you during your turn, do these steps in `SentientSystemsCore_UI`:
	1. Switch to player 1. On `Events.LocalPlayerChanged`, set slot 0 to `SS_TAKEN` and call `Network.BroadcastPlayerInfo(0)`.
	2. After `Events.PlayerInfoChanged` for player 0, wait for 10 `Events.GameCoreEventPublishComplete` events, then send the deal.
	3. Switch back to player 0, and set all the seats again.
8. Read who answered each deal in `DiplomacyManager.csv`, and what moved in `DiplomacyDeals.log`. Both are in the game's `Logs` folder.

## Results

A game with 12 civs, from turn 96 to turn 99. Each deal was a gift of gold from its sender:

| Deal | Local player at the send | Your turn | Result |
| --- | --- | --- | --- |
| 0 to 1, 60 gold | 0 | Active | Pending. Player 1 accepted it after a switch during your turn. The game froze on the switch back |
| 0 to 1, 60 gold | 0 | Active | Pending. Player 1 accepted it after your turn. Your gold went from 13,477 to 13,417, and player 1's from 707 to 767 |
| 0 to 2, 50 gold | 0 | Active | Pending. Player 2 refused it after your turn, with `HUMAN_REFUSE_DEAL`. No gold moved |
| 1 to 0, 40 gold | 1 | Over | `AI_ACCEPT_DEAL` from player 0 at once |
| 1 to 0, 40 gold | 0 | Active, then over | Not pending. An empty session opened both times |
| 1 to 0, 40 gold, with player 1 a computer player | 0 | Active | Never reached player 0. `HasPendingDeal(1, 0)` was true and `HasPendingDeal(0, 1)` false |
| 1 to 0, 40 gold, in a switch that went straight back | 1 | Active | `AI_ACCEPT_DEAL` from player 0, and enacted within seconds of the switch back |
| 1 to 0, 25 gold, with slot 0 set back in the same call as the send | 1 | Active | `AI_ACCEPT_DEAL` from player 0, and enacted |
| 1 to 0, 35 gold, sent after `PlayerInfoChanged` for slot 0 | 1 | Active | Pending. You accepted it. Your gold went from 13,620 to 13,655, and player 1's from 581 to 546 |
| 2 to 1, 30 gold, after player 1's turn | 2 | Over | `AI_ACCEPT_DEAL` from player 1 at once |
| 1 to 2, 30 gold | 1 | Over | Pending. Player 2 accepted it. Player 1's gold went from 487 to 457, and player 2's from 586 to 616 |

While you were the local player, player 1 also accepted the first deal with a copy of its items made by hand. Nothing happened, and the deal stayed pending.

Date checked: running game on Windows on 2026-12-22.
