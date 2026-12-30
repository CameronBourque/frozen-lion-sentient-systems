# A switch that keeps the view

Status: confirmed. The human player can move to a held-back player while the fog of war and the minimap stay with player 0, in a running game on Windows. The panels still follow the human player, unless they get the override in [own-panels.md](own-panels.md).

Whether the human player can move to an agent while the view stays with you. Part of [computer slots](README.md).

The native AI was held back the way [hold-back.md](hold-back.md#what-we-know-now) describes, with one more call in the handler.

## Questions

None open.

## What we know now

- **No call moves the human player alone.** `PlayerManager` has two setters, `SetLocalPlayerAndObserver` and `SetLocalObserverTo`, in `GameCore_Tuner`. In `SentientSystemsCore_UI` it has neither. Confirmed, 2026-12-22. Both also work from a mod's gameplay script, as the next bullet says.
- **The agent players mod keeps the view by itself.** In a new hosted game, its switches kept player 0 as the observer in 5 of 5 rounds with two agents, and lost no seat or turn. In a recording of three of them, the fog of war and the minimap stayed player 0's. Confirmed, 2026-12-30.
- **An agent's requests act while the view stays with you.** In those rounds, each end turn acted, and so did a rock band's concert, for 2,000 tourism. A deal, a war, and a peace [did too](../../tuner/your-screen-switch.md#a-switch-during-your-turn). Confirmed, 2026-12-30.
- **Two calls keep the view.** `SetLocalPlayerAndObserver(id)`, then `SetLocalObserverTo(0)`, make that player the human player and leave the view with player 0. Confirmed, 2026-12-22:
  - In `GameCore_Tuner`, `Game.GetLocalPlayer()` was the held-back player and `Game.GetLocalObserver()` was 0, still so 5 s after the switch.
  - The fog of war, the unit flags on the map, and the minimap were player 0's.
  - The held-back player's units waited with full moves, so the native AI stayed held back.
  - `UnitManager.RequestOperation` with `MOVE_TO` moved the held-back player's warrior.
- **The UI reads the wrong observer.** In `SentientSystemsCore_UI`, `Game.GetLocalObserver()` returned the held-back player while the screen showed player 0's fog. Read the observer in `GameCore_Tuner`. Confirmed, 2026-12-22.
- **The panels follow the human player.** The top panel, the world tracker, the diplomacy ribbon, the turn button's prompt, and the tech tree were the held-back player's. Confirmed, 2026-12-22.
- **The view moves twice at the switch.** The switch to the held-back player brought about four times the plot visibility events of `SetLocalPlayerAndObserver` alone. The switch back to player 0 brought the same number. Confirmed, 2026-12-22.
- **A switch on player 0's own turn lets the native AI play it.** The turn went from 1 to 3 during a run that switched to player 1 and back by hand on player 0's turn. Switch at a turn start instead. Seen once, 2026-12-22.

## Method

List the functions of `PlayerManager` and `Game` in `GameCore_Tuner` and in `SentientSystemsCore_UI`, the way [hold-back.md](hold-back.md#method) does.

To keep the view with player 0 while player 1 is held back, run this in `GameCore_Tuner`:

```lua
SSProbeSeat = function(playerID)
	if playerID == 0 or playerID == 1 then
		PlayerManager.SetLocalPlayerAndObserver(playerID)
		PlayerManager.SetLocalObserverTo(0)
	end
end
GameEvents.PlayerTurnStarted.Add(SSProbeSeat)
```

In `SentientSystemsCore_UI`, count `Events.PlotVisibilityChanged` and `Events.UnitVisibilityChanged` from one end turn to 5 s after it.

End each turn with `UI.RequestAction(ActionTypes.ACTION_ENDTURN)` from `SentientSystemsCore_UI`. On the held-back player's turn, compare the panels on screen with each player's yields, gold, and research from the tuner.

## Results

The game had player 0 as the human player, Kupe, and player 1, Menelik II, held back, with two more civs. Kupe had a settler and a warrior at sea, and Menelik II had one city.

Each row is one switch, on turns 4 to 7.

| Switch | Calls | Turn | Plot events | Unit events |
| --- | --- | --- | --- | --- |
| To player 1 | `SetLocalPlayerAndObserver` | 6 | 59 | 2 |
| To player 1 | Both calls in the handler | 5 | 217 | 5 |
| To player 1 | Both calls in the handler | 7 | 223 | 6 |
| To player 1 | `SetLocalObserverTo(0)` on `Events.LocalPlayerChanged` | 4 | 217 | 4 |
| To player 0 | `SetLocalPlayerAndObserver` | 6 | 105 | 2 |
| To player 0 | Both calls in the handler | 5 and 7 | 105 each | 2 each |

`SetLocalObserverTo(0)` also works later. On turn 3, a call about 10 s after the switch moved the view back to player 0, with 156 plot events.

On player 1's turn 7, the screen compared with the tuner this way:

| Part of the screen | Whose it was | On screen |
| --- | --- | --- |
| Fog of war, unit flags, and minimap | Player 0's | Kupe's two units and the sea around them |
| Top panel | Player 1's | 3 science, 1.5 culture, and 30 gold, where player 0 had 2, 2, and 5 |
| Turn button | Player 1's | **Choose Production**, where player 0 had no city |
| Tech tree | Player 1's | Menelik II at the turn marker |

Date checked: running game on Windows on 2026-12-22 and 2026-12-30, and the game files on 2026-12-22.
