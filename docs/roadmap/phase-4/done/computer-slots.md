# Phase 4: computer slot steps

The done steps of [phase 4](../README.md) that test an agent in a computer slot and what reaches it.

## Agent in a computer slot

Pull request: docs: test an agent in a computer slot.

It found one way to hold back the native AI for a computer player in a single-player game: a `GameEvents.PlayerTurnStarted` handler that moves the human player to that player at its turn start, and back to player 0 at player 0's turn start.

- **Held back.** Over two turns, each held-back player waited with full moves as the human player, and the computer players without the handler kept playing. It held back one player in a game with two civs, and two players in a game with 18 civs and 18 city-states.
- **Reload.** A load drops the handler, and the native AI plays those players again. The handler, added again after the load, held them back.
- **What failed.** The slot status changed from the UI state, autoplay, and `UnitManager.FinishMoves` at the turn start. No AI object has a call that turns the AI off.
- **Open.** Some units moved one tile after a held-back turn ended, and a save made during a held-back turn isn't tested.

Where the results live:

- The way, the failed candidates, and the open questions are in [findings/lua/computer-slots/hold-back.md](../../../findings/lua/computer-slots/hold-back.md).
- The answer to question 1 of the computer slot test is in [design/agents/slot-type.md](../../../design/agents/slot-type.md#computer-slot-test).

## Requests for another player

Pull request: docs: test requests for another player.

It found that the core mod's requests act for a held-back player only during its turn, while it is the local player. No action uses the local player, because each takes the player ID, but the game carries out a request only for the local player during its turn.

- **During its turn.** Moving a unit, production, buying, research, civics, policies, and the end turn each acted for the held-back player, as they did for player 0.
- **Outside its turn.** The move and the purchase failed. Production, research, and civics returned `ok` and were dropped. The end turn ended player 0's turn instead.
- **Plan.** One guard in `SentientSystems_RunAction` refuses an action for a player who isn't playing, in [actions for the playing player](../actions-for-playing-player.md). The other local player assumptions go to the steps that own that code.
- **Open.** A policy change outside the held-back turn isn't tested, because the native AI filled the slots first.

Where the results live:

- The results and the list of what assumes the local player are in [findings/lua/computer-slots/requests.md](../../../findings/lua/computer-slots/requests.md).
- The answer to question 2 of the computer slot test is in [design/agents/slot-type.md](../../../design/agents/slot-type.md#computer-slot-test).

## Computer slot turns

Pull request: docs: test when a computer slot agent plays.

It found that a held-back player's turn comes in ID order, as its own turn, and stays open until its end turn, with every later player waiting.

- **Turn start.** The hold-back handler makes the player human inside `GameEvents.PlayerTurnStarted`, and `Events.PlayerTurnActivated` fires about 0.1 s later with it as the local player, so `AGENT_TURN` prints for it.
- **Waiting.** Its turn stayed open for 20 s on three turns and for 300 s on one. The rest of the round followed within 0.4 s of its end turn. Nothing else ended it.
- **You.** Player 0 can't act during a held-back turn. A move for player 0 was refused, and worked on player 0's own turn. So you wait for the whole of an agent's turn.
- **Events.** `Events.LocalPlayerTurnBegin` and `GameEvents.PlayerTurnEnded` didn't fire. The local player stays the held-back player until player 0's turn starts.

Where the results live:

- The timings, the long hold, and the check on player 0 are in [findings/lua/computer-slots/turns.md](../../../findings/lua/computer-slots/turns.md).
- The answer to question 3 of the computer slot test is in [design/agents/slot-type.md](../../../design/agents/slot-type.md#computer-slot-test).
- What the turn signal needs for a computer slot is in [design/agents/turn-loop/turn-signal.md](../../../design/agents/turn-loop/turn-signal.md).

## Computer slot diplomacy

Pull request: docs: test diplomacy with a computer slot.

It found that two AIs settle their diplomacy with no session, and that an AI asks a held-back player the same way it asks a human player.

- **Between two AIs.** No statement went between two AIs, and 656 polls found no session open between them. They still enacted deals and declared friendship, which the UI state sees only through events such as `Events.DiplomacyDealEnacted`.
- **Requests while the held-back player is the human player.** An AI that plays after it opens a leader screen at once, and the core mod prints `AGENT_SESSION` and answers it for that player.
- **Requests while it is a computer player.** An AI that plays before it opens a session that waits, with no statement, while the AI turns go on. The statement arrives when the held-back player's turn starts.
- **No native answer.** The native AI didn't answer any session for the held-back player.
- **Freeze.** One run froze the game at player 0's turn start, after three held-back turns. Each switch of the human player throws a `UnitFlagManager.lua` error.

Where the results live:

- The sessions and agreements between two AIs are in [findings/actions/diplomacy/between-ais.md](../../../findings/actions/diplomacy/between-ais.md).
- How a request reaches a held-back player, and the sessions that ended with no statement, are in [findings/actions/diplomacy/computer-slot-requests.md](../../../findings/actions/diplomacy/computer-slot-requests.md).
- The freeze and the flag errors are in [findings/lua/computer-slots/hold-back.md](../../../findings/lua/computer-slots/hold-back.md).
- The answer to question 5 of the computer slot test is in [design/agents/slot-type.md](../../../design/agents/slot-type.md#computer-slot-test), and the diplomacy section's decision is in [design/core/mod/state.md](../../../design/core/mod/state.md).
- The diplomacy findings moved into [findings/actions/diplomacy/](../../../findings/actions/diplomacy/README.md).

## Deals between held-back players

Pull request: docs: test deals between held-back players.

It found that a deal sent on the receiver's turn waits for the receiver, who accepts or refuses it with no native AI, and that such a deal opens no screen.

- **On the receiver's turn.** A gift from Poundmaker, sent on Qin's held-back turn, waited as Qin's incoming deal. `SentientSystems_RespondToDeal` accepted one and refused another, and Poundmaker's native AI took no part.
- **Outside the receiver's turn.** Qin's native AI accepted and refused deals from Poundmaker at once on Poundmaker's turn. A gift from player 0 to Qin, after Qin's turn, got no answer, its session stayed open, and the end turn refused.
- **No screen.** A held deal for player 0 opened no leader screen. `Events.DiplomacyStatement` fired from Lua arrives with no values.
- **Leader screen.** After the switches, its buttons stayed off on player 0's turn, and opening it froze or crashed the game in some runs, each time with Poundmaker held back or a deal session stuck open.

Where the results live:

- The deals and their open questions are in [findings/actions/diplomacy/between-held-back-players.md](../../../findings/actions/diplomacy/between-held-back-players.md).
- The leader screen's turn flag is in [findings/lua/computer-slots/turns.md](../../../findings/lua/computer-slots/turns.md#what-we-know-now).
- The freezes and the crash are in [findings/lua/computer-slots/hold-back.md](../../../findings/lua/computer-slots/hold-back.md#results).
- The answer to question 6 of the computer slot test is in [design/agents/slot-type.md](../../../design/agents/slot-type.md#computer-slot-test).

## Two people in single player

Pull request: docs: test a second person playing a held-back player.

It found that the view follows the human player at each switch, and that late in a game some switches stall the game for minutes, for a reason not yet known.

- **The view.** The fog, flags, banners, top panel, notifications, and launch bar follow each switch, and each popup opens on its own player's turn. The Government screen and the leader screen keep the old player until a handler on `Events.LocalPlayerChanged` refreshes them.
- **Deals.** A gift between the two people went to the receiver's native AI, which accepted it at once.
- **The freeze.** It was a stall. From the turn 96 save, each switch paused the game for 3 to 6 s, and some stalled it for 9 to 21 minutes. With no switch, the same turns ran with no pause. The `UnitFlagManager.lua` error is a base-game bug and isn't the cause.

Where the results live:

- The view and the deals are in [findings/lua/computer-slots/second-person.md](../../../findings/lua/computer-slots/second-person.md).
- The stalls are in [findings/lua/computer-slots/switch-stalls.md](../../../findings/lua/computer-slots/switch-stalls.md), and question 3 of [hold-back.md](../../../findings/lua/computer-slots/hold-back.md#questions) links them.
- The answer to question 7 of the computer slot test is in [design/agents/slot-type.md](../../../design/agents/slot-type.md#computer-slot-test), and what the cover card must hide is in [design/agents/cover-and-spectator.md](../../../design/agents/cover-and-spectator.md#cover-card).
- The stall risk is in [risks.md](../../../risks.md).
