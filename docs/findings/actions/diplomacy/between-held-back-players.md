# Deals between held-back players

Status: open. How a deal sent on the receiver's turn waits for it is confirmed in a running game with Gathering Storm, through the tuner. The native AI answered some deals sent outside the receiver's turn and not another, for no known reason. How a person sees a held deal is not known.

Who answers a deal between two held-back players, or between player 0 and a held-back player, and whether a deal can wait for its receiver's turn. How an AI's request reaches a held-back player is in [computer-slot-requests.md](computer-slot-requests.md).

## Questions

1. How can a deal sent on a person's turn show to that person? No screen opens for it, and `Events.DiplomacyStatement` fired from Lua arrives with no values. See the results.
2. Why did player 2's native AI answer player 1's deals on player 1's turn, but not player 0's deal on player 0's turn? In the second case, player 2 had already played its held-back turn that round, and player 0 was the sender. See the results.

   In a later game, player 0's native AI accepted a gift from held-back player 1 at once, after player 0's turn that round. So a receiver that has played its turn can still answer. See [second-person.md](../../lua/computer-slots/second-person.md#results).
3. Where does a deal that the native AI never answers go? Its session stayed open, and the game crashed before player 0's turn ended.

## What we know now

The native AI was held back the way [lua/computer-slots/hold-back.md](../../lua/computer-slots/hold-back.md#what-we-know-now) describes. Outside its own turn, a held-back player is a computer player, and so is player 0. Confirmed on Windows on 2026-12-21.

- **On the sender's turn, before the receiver's turn, the native AI answered at once.** A deal from held-back player 1 to held-back player 2, sent on player 1's turn, got player 2's answer in the same call, through the native AI:
  - A gift got `AI_ACCEPT_DEAL`, and `Events.DiplomacyDealEnacted` fired.
  - A request for gold got `AI_REFUSE_DEAL`, and nothing changed.
  - A gift from player 1 to player 0 got `AI_ACCEPT_DEAL` from player 0's native AI, and went through.
- **After the receiver's turn, the native AI didn't answer.** A gift from player 0 to held-back player 2, sent on player 0's turn after player 2's held-back turn, got no statement:
  - Player 2's incoming working deal held it, and `SentientSystems_GetProposedDeal(2, 0)` found it, while player 2's `IsHuman()` was false.
  - `CloseSession` on its session fired no `Events.DiplomacySessionClosed`, and the session still read as open.
  - `SentientSystems_EndTurn(0, true)` refused, because the open session reads as a leader screen waiting for player 0.
- **On its turn, the receiver answers.** The same deal from player 1, sent on player 2's turn while player 2 was the human player, got no answer and no statement:
  - Player 2's incoming working deal held it, and `SentientSystems_GetProposedDeal(2, 1)` found it.
  - `SentientSystems_RespondToDeal(2, 1, true)` enacted it. Player 1 answered with `HUMAN_ACCEPT_DEAL`, and its native AI took no part.
  - `SentientSystems_RespondToDeal(2, 1, false)` refused it. Player 1 sent only a `NONE` statement, and the session closed.
- **A deal goes out from a player who isn't the local player.** `DealManager.SendWorkingDeal` from player 1 reached player 2 while player 2 was the local player. The requests in [lua/computer-slots/requests.md](../../lua/computer-slots/requests.md#what-we-know-now) act only for the local player.
- **A held deal opens no screen.** A deal from player 1 sent on player 0's turn waited in an open session. `DiplomacyActionView`, `DiplomacyDealView`, and `LeaderScene` stayed hidden and out of the popup queue, and the player saw no screen and no notification.

  `DiplomacyActionView.lua` opens on `Events.DiplomacyStatement`, and a sent deal fires none. `Events.DiplomacyStatement(1, 0, values)` fired from `SentientSystemsCore_UI` reached the listeners with `values` as `nil`, and opened nothing.
- **A closed session can still read as open.** During player 1's turn, `FindOpenSessionID(1, 2)` returned session 65538 after `CloseSession` and `Events.DiplomacySessionClosed`, and each later `RequestSession` got the same ID.

  After the refusal on player 2's turn, it returned `nil` a few seconds later.

## Method

1. Hold back players 1 and 2 with the handler in [lua/computer-slots/hold-back.md](../../lua/computer-slots/hold-back.md#method), with player 0 in its seat list.
2. In `SentientSystemsCore_UI`, log `Events.DiplomacyStatement`, with `DiplomacyManager.GetKeyName` of its `StatementType` and `StatementSubType`, and `DiplomacyIncomingDeal`, `DiplomacyDealEnacted`, `DiplomacySessionClosed`, `PlayerTurnActivated`, and `PlayerTurnDeactivated`.
3. To send a deal, run this in `SentientSystemsCore_UI`, with `from`, `to`, the giver, and the amount set:

	```lua
	DealManager.ClearWorkingDeal(DealDirection.OUTGOING, from, to)
	local deal = DealManager.GetWorkingDeal(DealDirection.OUTGOING, from, to)
	local item = deal:AddItemOfType(DealItemTypes.GOLD, giver)
	item:SetAmount(amount)
	deal:Validate()
	DiplomacyManager.RequestSession(from, to, "MAKE_DEAL")
	DealManager.SendWorkingDeal(DealProposalAction.PROPOSED, from, to)
	```

4. Send deals on player 1's turn. End it with `SentientSystems_EndTurn`, and send the same deal on player 2's turn. Answer it with `SentientSystems_RespondToDeal(2, 1, accept)`.
5. Read each player's gold with `GetTreasury():GetGoldBalance()`, before and after.
6. On player 0's turn, send a deal from player 1 to player 0. Read `IsHidden()` and `UIManager:IsInPopupQueue` of `/InGame/DiplomacyActionView`, `DiplomacyDealView`, and `LeaderScene`.

## Results

A single-player game with Gathering Storm, on turn 96, with 12 civs and player 0 as Ambiorix. Players 1, Poundmaker, and 2, Qin, had met, were at peace, and were held back:

| Turn | Deal | Answer | Result |
| --- | --- | --- | --- |
| Player 1's, turn 96 | Player 1 gives player 2 100 gold | `AI_ACCEPT_DEAL` from player 2, in the same call | Enacted. Player 2's gold went from 554 to 654 |
| Player 1's, turn 96 | Player 1 asks player 2 for 100 gold | `AI_REFUSE_DEAL` from player 2, in the same call | Nothing changed |
| Player 1's, turn 96 | Player 1 gives player 2 50 gold | `AI_ACCEPT_DEAL` from player 2, in the same call | Enacted |
| Player 1's, turn 96 | Player 1 gives player 0 50 gold | `AI_ACCEPT_DEAL` from player 0, in the same call | Enacted |
| Player 2's, turn 96 | Player 1 gives player 2 50 gold, then player 2 accepts | None until the accept, then `NONE` and `HUMAN_ACCEPT_DEAL` from player 1 | Enacted. Player 1 went from 785 to 735, and player 2 from 902 to 952 |
| Player 2's, turn 96 | Player 1 gives player 2 50 gold, then player 2 refuses | None until the refusal, then `NONE` from player 1 | Nothing changed. The session closed |
| Player 0's, turn 97 | Player 1 gives player 0 50 gold | None | The deal waited in session 1. No screen opened |

A third run from the same save held back only player 2:

| Turn | Deal | Answer | Result |
| --- | --- | --- | --- |
| Player 0's, turn 97 | Player 0 gives player 2 10 gold | None | The deal waited in session 2, and player 2's gold stayed at 752. `CloseSession` didn't close it, and the end turn refused |

After player 2's turn ended, player 3 proposed a deal to player 2, which was still the human player. It waited until `SentientSystems_RespondToDeal(2, 3, false)` refused it, and player 0's turn 97 started after that. This happened the same way in three runs of the round.

Opening a leader screen after the switches froze or crashed the game in some runs. Those results are in [lua/computer-slots/hold-back.md](../../lua/computer-slots/hold-back.md#results).

Date checked: running game on Windows on 2026-12-21.
