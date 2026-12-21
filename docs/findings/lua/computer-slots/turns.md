# Turns of a held-back player

Status: confirmed. In a running game on Windows, a held-back player's turn started in ID order and stayed open until its end turn, for 20 s on three turns and for 5 minutes on one. Every later player and the next game turn waited for it, and player 0 couldn't act in the meantime.

When a computer player whose native AI is held back takes its turn, and whether the turn waits for it. This is question 3 of the [computer slot test](../../../design/agents/slot-type.md#computer-slot-test). Part of [computer slots](README.md).

The native AI was held back the way [hold-back.md](hold-back.md#what-we-know-now) describes.

## Questions

None open.

## What we know now

- **The held-back turn starts in ID order.** Each round went player 0, player 1, player 62, player 63, as [contexts.md](../contexts.md) found for computer players. Confirmed, 2026-12-20.
- **The hold-back handler runs inside the turn start, and the UI sees a human player.** Confirmed, 2026-12-20:
  - In `GameEvents.PlayerTurnStarted`, player 1's `IsHuman()` was false before the handler and true after it, with `Game.GetLocalPlayer()` 1.
  - `Events.PlayerTurnActivated` for player 1 fired 0.08 to 0.17 s later, with `isFirstTime` true, `IsHuman()` true, and player 1 as the local player. That is the event that prints `AGENT_TURN`.
- **The turn waits for the held-back player's end turn.** Player 1's turn stayed open for 20 s on each of three turns, until `UI.RequestAction(ActionTypes.ACTION_ENDTURN)` from `SentientSystemsCore_UI`. Confirmed, 2026-12-20:
  - Players 62 and 63 started only after player 1's turn ended, 0.03 s later.
  - `Events.TurnEnd`, the next game turn, and player 0's next turn came after them, within 0.3 s of player 1's end turn.
  - So you wait for the whole of an agent's turn in a computer slot, as you would for a human player in hotseat.
- **Nothing ends a held-back turn but its end turn.** On turn 4, player 1's turn stayed open for 300 s, and the rest of the round followed within 0.4 s of its end turn. The game had no turn timer. Confirmed, 2026-12-20.
- **Player 0 can't act during a held-back turn.** During player 1's turn on turn 5, player 0's `IsHuman()` and `IsTurnActive()` were false, and only player 1's were true. Confirmed, 2026-12-20:
  - `SentientSystems_MoveUnit(0, ...)` failed with `The game won't start that move.`, and the warrior kept its tile and its 2 moves.
  - On player 0's own turn 6, the same move worked.
  - `UI.CanEndTurn()` was true, and an end turn from `SentientSystemsCore_UI` ends the local player's turn, which is player 1's. See [requests.md](requests.md#what-we-know-now).
- **The local player stays the held-back player until player 0's turn starts.** During the turns of players 62 and 63, `Game.GetLocalPlayer()` was 1. The handler gave player 0 the human player back at its own turn start. Confirmed, 2026-12-20.
- **Which turn events fire.** In `SentientSystemsCore_UI`, `Events.LocalPlayerTurnEnd` fired at the end of player 0's turn and of player 1's turn. `Events.TurnBegin` fired before player 0's `PlayerTurnActivated`, and `Events.TurnEnd` after player 63's `PlayerTurnDeactivated`. Confirmed, 2026-12-20:
  - `Events.LocalPlayerTurnBegin` didn't fire for either player, though [popups.md](../../actions/popups.md) saw it once after a lock.
  - `GameEvents.PlayerTurnEnded` exists in `GameCore_Tuner` and didn't fire.
- **The leader screen's buttons stay off on player 0's turn.** `DiplomacyActionView.lua` turns off its buttons while its `g_bIsLocalPlayerTurn` is false. `LocalPlayerTurnEnd` sets it false, and only `LocalPlayerTurnBegin` sets it true. Confirmed in a game with Gathering Storm, 2026-12-21:
  - On player 0's turn 97, after held-back players 1 and 2 played turn 96, `g_bIsLocalPlayerTurn` read `false` in the `DiplomacyActionView` state, and the leader screen's buttons didn't respond.
  - `Events.LocalPlayerTurnBegin()` fired from `SentientSystemsCore_UI` set it to `true`. In one run, the buttons of player 2's leader screen then showed enabled. In another, with only player 2 held back, they still didn't respond.
- **`os.clock()` counts whole seconds.** In both states, its value changed only in steps of 1. The times below come from the probe, when each line reached it. Confirmed, 2026-12-20.

## Method

Hold back player 1 with the handler in [hold-back.md](hold-back.md#method). Each handler below prints the event, the player, `IsHuman()`, and `Game.GetLocalPlayer()`:

- In `GameCore_Tuner`, a `GameEvents.PlayerTurnStarted` handler before the hold-back handler and one after it, and a `GameEvents.PlayerTurnEnded` handler.
- In `SentientSystemsCore_UI`, handlers for `Events.PlayerTurnActivated`, `PlayerTurnDeactivated`, `LocalPlayerTurnBegin`, `LocalPlayerTurnEnd`, `TurnBegin`, and `TurnEnd`.

A probe script on the tuner connection prints each line with the time it arrived. When `PlayerTurnActivated` fires for player 0, it waits 5 s, and for player 1, 20 s.

Then it sends `UI.RequestAction(ActionTypes.ACTION_ENDTURN)` to `SentientSystemsCore_UI`. After three rounds, it removes the handlers. For the long hold, it waits 300 s for player 1, for one round.

To check player 0 during a held-back turn, add only the hold-back handler and end player 0's turn.

Then, from `GameCore_Tuner`, print each player's `IsHuman()` and `IsTurnActive()`. From `SentientSystemsCore_UI`, move one of player 0's units to an open land tile next to it. End player 1's turn, and send the same move on player 0's turn.

## Results

The game was on turn 1, with player 0 as the human player, Robert the Bruce, and player 1 as Ludwig. The other players were the Free Cities, 62, and the barbarians, 63. Times are seconds from the probe's start.

| Turn | Player 0's turn ends | Player 1's turn activates | Player 1's turn ends | Players 62 and 63 | Player 0's next turn activates |
| --- | --- | --- | --- | --- | --- |
| 1 | 5.48 | 5.68 | 25.75 | 25.78 to 25.88 | 26.05 |
| 2 | 31.14 | 31.25 | 51.34 | 51.37 to 51.47 | 51.63 |
| 3 | 56.71 | 56.82 | 76.91 | 76.94 to 77.04 | 77.20 |
| 4 | 5.61 | 5.74 | 305.83 | 305.86 to 305.96 | 306.14 |

Turn 4 was the long hold, a second run of the probe, so its times start again from 0.

On turn 5, player 0's warrior was at (25,21) with 2 moves, and the move was to (26,21):

| Request | During player 1's held turn 5 | On player 0's turn 6 |
| --- | --- | --- |
| `SentientSystems_MoveUnit(0, 131073, 26, 21)` | Failed: `The game won't start that move.` The warrior stayed at (25,21) with 2 moves | Moved to (26,21), with 1 move left |

Date checked: running game on Windows on 2026-12-20, and the leader screen's flag on 2026-12-21.
