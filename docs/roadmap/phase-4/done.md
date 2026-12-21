# Phase 4: done steps

The steps of [phase 4](README.md) that are done, each with the pull request it merged in, what it delivered, and where its results live. The step table's `#` column sets their order.

## Agent in a computer slot

Pull request: docs: test an agent in a computer slot.

It found one way to hold back the native AI for a computer player in a single-player game: a `GameEvents.PlayerTurnStarted` handler that moves the human player to that player at its turn start, and back to player 0 at player 0's turn start.

- **Held back.** Over two turns, each held-back player waited with full moves as the human player, and the computer players without the handler kept playing. It held back one player in a game with two civs, and two players in a game with 18 civs and 18 city-states.
- **Reload.** A load drops the handler, and the native AI plays those players again. The handler, added again after the load, held them back.
- **What failed.** The slot status changed from the UI state, autoplay, and `UnitManager.FinishMoves` at the turn start. No AI object has a call that turns the AI off.
- **Open.** Some units moved one tile after a held-back turn ended, and a save made during a held-back turn isn't tested.

Where the results live:

- The way, the failed candidates, and the open questions are in [findings/lua/computer-slots/hold-back.md](../../findings/lua/computer-slots/hold-back.md).
- The answer to question 1 of the computer slot test is in [design/agents/slot-type.md](../../design/agents/slot-type.md#computer-slot-test).
