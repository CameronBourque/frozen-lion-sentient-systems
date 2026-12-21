# Deals between held-back players

Test whether a deal between two held-back players, or between you and a held-back player, waits for its receiver's turn or gets the native AI's answer. Part of [phase 4](README.md).

Outside its turn, a held-back player is a computer player, so the native AI may answer a deal sent to it. [findings/actions/diplomacy/computer-slot-requests.md](../../findings/actions/diplomacy/computer-slot-requests.md) tested only an AI's requests to a held-back player.

## Tasks

1. **Two held-back players.** Hold back players 1 and 2 with the handler in [hold-back.md](../../findings/lua/computer-slots/hold-back.md#method). On player 1's turn, declare war on player 2 with `SentientSystems_DeclareWar`. On a later turn of player 1, call `SentientSystems_ProposePeace(1, 2)`.

   Then send player 2 an open borders deal from player 1 with `DealManager.SendWorkingDeal(DealProposalAction.PROPOSED, 1, 2)`. For each, check whether player 2's native AI answers before player 2's turn, or a session waits for it. Commit: `docs: test deals between two held-back players`.
2. **You and a held-back player.** Repeat both calls from player 0 to held-back player 1 on player 0's turn, and from player 1 to player 0 on player 1's turn. Commit: `docs: test deals between you and a held-back player`.
3. **A deal held for its receiver.** If the native AI answers in either task, look for a way to settle a deal on its receiver's turn with no answer from the native AI.

   List `DealManager` and `DiplomacyManager` in `GameCore_Tuner` and `SentientSystemsCore_UI`, and try enacting a stored deal from each. Commit: `docs: test a deal held for its receiver's turn`.

## Done when

A finding says, for a deal between two held-back players and between you and a held-back player, who answers it and when. If the native AI answers, the finding says whether a deal can be held and settled on its receiver's turn.

## Record

- [findings/actions/diplomacy/](../../findings/actions/diplomacy/README.md): a new file for deals between held-back players, with its index row.
- [design/agents/slot-type.md](../../design/agents/slot-type.md#computer-slot-test): a new question in the computer slot test, with its answer.
- [risks.md](../../risks.md): a risk for deals between held-back players, if none can be settled on the receiver's turn.
