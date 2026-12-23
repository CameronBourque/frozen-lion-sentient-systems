# Deals in a local game

Status: open. In a local game, a deal sent the normal way never reached its human receiver, and kept opening the sender's turn again. A deal written into the receiver's incoming deal, on the receiver's turn, could be accepted and refused.

How a deal between you and an agent, or between two agents, is sent, accepted, and refused when the players take their turns one at a time.

How the game gets its human seats is in [local-human-seats.md](../../tuner/local-human-seats.md). A hosted game, where the turns are active together, is in [between-human-seats.md](between-human-seats.md). Wars, peace, and AI requests are in [local-game-wars.md](local-game-wars.md).

## Questions

1. Do deals with items other than gold and peace work the same way when written on the receiver's turn? Gold, favor, and peace were the only items tested.
2. Why did player 2's turn begin again after its first end turn on turn 96? It had no open session and no pending deal, and a second end turn worked.

## What we know now

Players 0, 1, and 2 were human, and you were player 0. Confirmed on Windows, 2026-12-23.

### A deal sent the normal way

`SendWorkingDeal` with `PROPOSED` is what the game's own deal screen sends.

- **The deal stays with its sender.** After a gift from player 0 to player 1, `DealManager.HasPendingDeal(0, 1)` was true and `HasPendingDeal(1, 0)` false. Player 1's incoming deal had no items, on player 0's turn and on its own. In a hosted game, `HasPendingDeal(1, 0)` is the true one.
- **It opens the sender's turn again.** Each end turn of player 0 or player 1 with such a deal pending made the same turn active again, within 1 s. With no deal, the turn ended.
- **The sender's slot doesn't matter.** With the sender in `SS_COMPUTER` and the receiver as the local player on its own turn, the deal still stayed with the sender.
- **The sender can withdraw it on its own turn.** `DealManager.SendWorkingDeal(DealProposalAction.CLOSED, from, to)` made `HasPendingDeal` false, and the next end turn worked. Sent outside the sender's turn, it left the deal pending.
- **A hook in our DLL delivers it.** The deal then waits for the receiver, as in a hosted game. See [dll/human-deals.md](../../dll/human-deals.md).
- **Withdrawing copies the items to the receiver.** Player 1's incoming deal then held the 21 gold. On player 1's turn, `RequestSession(0, 1, "MAKE_DEAL")` and an accept moved it.

### A deal written on the receiver's turn

- **The receiver accepts it.** With a session open and the items written into its incoming deal, `SentientSystems_RespondToDeal` moved the gold. It worked from you to an agent, from an agent to you, and between the two agents.
- **The receiver refuses it.** No gold moved, for you and for each agent.
- **The sender does nothing.** It isn't the local player, its turn is over or hasn't begun, and its native AI doesn't answer.
- **Nothing stays pending.** `HasPendingDeal` stayed false, and the accept or the refusal closed the session. Your turn and player 1's ended normally after these deals.
- **No leader screen opened for you.** An agent's offer to you waited in an open session, with no new screen. [local-game-notices.md](local-game-notices.md#the-leader-screen) says how to open it.
- **The items stay in the incoming deal.** They were still there after the answer, with no session. Clear the incoming deal before you write the next one.

## Method

1. Load the turn 96 save in [switch-stalls.md](../../lua/computer-slots/switch-stalls.md#method) with `GameConfiguration.SetToDefaults()` and `SERVER_TYPE_NONE`. Set the seats of players 0 to 2 as [local-human-seats.md](../../tuner/local-human-seats.md#method) says.
2. Choose an escape route for each of player 0's escaping spies with `SentientSystems_ChooseEscapeRoute(0, "DISTRICT_CITY_CENTER")`. Until the last one has a route, a forced end turn does nothing.
3. Add the override in step 8 of [between-human-seats.md](between-human-seats.md#method).
4. To test a deal sent the normal way, send it as [between-held-back-players.md](between-held-back-players.md#method) does, close the session, and end the sender's turn. Print the items and `HasPendingDeal` in both directions.
5. Withdraw the deal on the sender's turn, and end the turn again.
6. To write a deal, end player 0's turn and switch to player 1 with the one-call switch in [human-seats.md](../../tuner/human-seats.md#method). Run this in `SentientSystemsCore_UI`, with `from`, `to`, and the amount set:

	```lua
	DiplomacyManager.RequestSession(from, to, "MAKE_DEAL")
	DealManager.ClearWorkingDeal(DealDirection.INCOMING, to, from)
	local deal = DealManager.GetWorkingDeal(DealDirection.INCOMING, to, from)
	deal:AddItemOfType(DealItemTypes.GOLD, from):SetAmount(amount)
	deal:Validate()
	```

7. Answer it with `SentientSystems_RespondToDeal(to, from, accept)`, and read each player's gold. End the turn, and repeat for player 2, then for player 0 on the next turn.

Reload the save after a deal gets stuck, because a later answer can act on its items.

## Results

Deals sent the normal way, on turns 96 and 97:

| Deal | Local player | Turn active | Result |
| --- | --- | --- | --- |
| 0 to 1, 60 gold, and 0 to 2, 50 gold | 0 | 0 | Pending with player 0. Its turn began again after each end turn |
| 1 to 0, 40 gold | 1 | 1 | Pending with player 1. Its turn began again |
| 2 to 1, 30 gold, with player 2 in `SS_COMPUTER` | 1 | 1 | Pending with player 2 |
| 0 to 1, 60 gold, with player 0 in `SS_COMPUTER` | 1 | 1 | Pending with player 0 |
| 0 to 1, 21 gold, after a full round | 0 | 0 | Pending with player 0. After the withdrawal, its turn ended. Player 1 accepted it on its own turn, and your gold went from 13,506.7 to 13,485.7 |

Deals written on the receiver's turn, in a new load with no stuck deal:

| Deal | Answer | Gold |
| --- | --- | --- |
| 0 to 1, 60 gold | Accepted | Yours went from 13,477.1 to 13,417.1 |
| 1 to 2, 31 gold | Accepted | Player 1's went from 1,045.5 to 1,014.5 |
| 0 to 2, 50 gold | Refused | No change |
| 1 to 0, 40 gold | Accepted | Yours went from 13,466.7 to 13,506.7, and player 1's from 1,014.5 to 974.5 |
| 2 to 0, 35 gold | Refused | No change |

Before that load, player 1 also accepted 17 gold from player 2 and refused 19.

Date checked: running game on Windows on 2026-12-23.
