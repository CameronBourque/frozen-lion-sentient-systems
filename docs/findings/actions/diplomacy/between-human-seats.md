# Deals between human seats

Status: open. An agent in a human seat accepted and refused a deal from you, after you ended your turn, in a running game with Gathering Storm. No deal from an agent waited for your answer, because your native AI accepted each one that arrived.

How a deal between you and an agent in a human seat is sent, accepted, and refused, and when in the turn each one acts. How the game is hosted and how the agents' turns end is in [tuner/human-seats.md](../../tuner/human-seats.md).

## Questions

1. How can an agent offer you a deal that you answer yourself? Each way tried is in the results. One way not tested is that you send the same deal to the agent, once you agree to it, and the agent accepts it.
2. Did the open leader screen cause the freeze after the switch during your turn? The later switches ran with it closed and your turn over, and none froze.
3. Does an agent's refusal of another agent's deal work the same way as its refusal of yours?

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
- **Your native AI answers for you.** A switch makes the player it leaves a computer player, and that player's native AI answered with `AI_ACCEPT_DEAL`. This happened after your turn, and in a switch during your turn that went straight back to you.
- **The switch that goes straight back kept your seat.** Your turn stayed active, and none of your 195 units moved. The switch back came 5 s after the switch to the agent.
- **A deal from a native AI does wait for you.** The game shows it as a "Deal Proposed" notification, `NOTIFICATION_DIPLOMACY_SESSION`, and opens no screen. `ViewPendingDeal(0, 1)` opened the leader screen, and `SentientSystems_RespondToDeal(0, 1, false)` refused the deal.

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
7. Read who answered each deal in `DiplomacyManager.csv`, and what moved in `DiplomacyDeals.log`. Both are in the game's `Logs` folder.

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
| 2 to 1, 30 gold, after player 1's turn | 2 | Over | `AI_ACCEPT_DEAL` from player 1 at once |
| 1 to 2, 30 gold | 1 | Over | Pending. Player 2 accepted it. Player 1's gold went from 487 to 457, and player 2's from 586 to 616 |

While you were the local player, player 1 also accepted the first deal with a copy of its items made by hand. Nothing happened, and the deal stayed pending.

Date checked: running game on Windows on 2026-12-22.
