# Turns of a held-back player

Status: open. Over three turns of a running game on Windows, a held-back player's turn started in ID order and stayed open until its end turn. Every later player and the next game turn waited for it. Whether anything ends a held-back turn on its own isn't tested.

When a computer player whose native AI is held back takes its turn, and whether the turn waits for it. This is question 3 of the [computer slot test](../../../design/agents/slot-type.md#computer-slot-test). Part of [computer slots](README.md).

The native AI was held back the way [hold-back.md](hold-back.md#what-we-know-now) describes.

## Questions

1. Does a held-back turn end by itself after a long wait, such as through a turn timer or the game's own idle checks? Each held turn here waited 20 s.

## What we know now

- **The held-back turn starts in ID order.** Each round went player 0, player 1, player 62, player 63, as [contexts.md](../contexts.md) found for computer players. Confirmed, 2026-12-20.
- **The hold-back handler runs inside the turn start, and the UI sees a human player.** Confirmed, 2026-12-20:
  - In `GameEvents.PlayerTurnStarted`, player 1's `IsHuman()` was false before the handler and true after it, with `Game.GetLocalPlayer()` 1.
  - `Events.PlayerTurnActivated` for player 1 fired 0.08 to 0.17 s later, with `isFirstTime` true, `IsHuman()` true, and player 1 as the local player. That is the event that prints `AGENT_TURN`.
- **The turn waits for the held-back player's end turn.** Player 1's turn stayed open for 20 s on each of three turns, until `UI.RequestAction(ActionTypes.ACTION_ENDTURN)` from `SentientSystemsCore_UI`. Confirmed, 2026-12-20:
  - Players 62 and 63 started only after player 1's turn ended, 0.03 s later.
  - `Events.TurnEnd`, the next game turn, and player 0's next turn came after them, within 0.3 s of player 1's end turn.
  - So you wait for the whole of an agent's turn in a computer slot, as you would for a human player in hotseat.
- **The local player stays the held-back player until player 0's turn starts.** During the turns of players 62 and 63, `Game.GetLocalPlayer()` was 1. The handler gave player 0 the human player back at its own turn start. Confirmed, 2026-12-20.
- **Which turn events fire.** In `SentientSystemsCore_UI`, `Events.LocalPlayerTurnEnd` fired at the end of player 0's turn and of player 1's turn. `Events.TurnBegin` fired before player 0's `PlayerTurnActivated`, and `Events.TurnEnd` after player 63's `PlayerTurnDeactivated`. Confirmed, 2026-12-20:
  - `Events.LocalPlayerTurnBegin` didn't fire for either player, though [popups.md](../../actions/popups.md) saw it once after a lock.
  - `GameEvents.PlayerTurnEnded` exists in `GameCore_Tuner` and didn't fire.
- **`os.clock()` counts whole seconds.** In both states, its value changed only in steps of 1. The times below come from the probe, when each line reached it. Confirmed, 2026-12-20.

## Method

Hold back player 1 with the handler in [hold-back.md](hold-back.md#method). Each handler below prints the event, the player, `IsHuman()`, and `Game.GetLocalPlayer()`:

- In `GameCore_Tuner`, a `GameEvents.PlayerTurnStarted` handler before the hold-back handler and one after it, and a `GameEvents.PlayerTurnEnded` handler.
- In `SentientSystemsCore_UI`, handlers for `Events.PlayerTurnActivated`, `PlayerTurnDeactivated`, `LocalPlayerTurnBegin`, `LocalPlayerTurnEnd`, `TurnBegin`, and `TurnEnd`.

A probe script on the tuner connection prints each line with the time it arrived. When `PlayerTurnActivated` fires for player 0, it waits 5 s, and for player 1, 20 s.

Then it sends `UI.RequestAction(ActionTypes.ACTION_ENDTURN)` to `SentientSystemsCore_UI`. After three rounds, it removes the handlers.

## Results

The game was on turn 1, with player 0 as the human player, Robert the Bruce, and player 1 as Ludwig. The other players were the Free Cities, 62, and the barbarians, 63. Times are seconds from the probe's start.

| Turn | Player 0's turn ends | Player 1's turn activates | Player 1's turn ends | Players 62 and 63 | Player 0's next turn activates |
| --- | --- | --- | --- | --- | --- |
| 1 | 5.48 | 5.68 | 25.75 | 25.78 to 25.88 | 26.05 |
| 2 | 31.14 | 31.25 | 51.34 | 51.37 to 51.47 | 51.63 |
| 3 | 56.71 | 56.82 | 76.91 | 76.94 to 77.04 | 77.20 |

Date checked: running game on Windows on 2026-12-20.
