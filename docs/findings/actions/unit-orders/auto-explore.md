# Auto-explore

Status: confirmed. Tested in a running game.

The game calls auto-explore uses, and how a unit leaves it. Part of the [unit orders](README.md).

"Confirmed in files" means what it means in [game-api.md](../../game-api.md).

## Questions

None open.

## What we know now

Auto-explore is the unit operation `UNITOPERATION_AUTOMATE_EXPLORE`, in `Gameplay/Data/UnitOperations.xml`. The panel lists it with the [stances](stances.md). Confirmed in files on 2026-11-27. Confirmed on Windows on 2026-11-27, with a scout:

- The request moved the scout one tile at once and spent its 3 moves. Its activity was `OPERATION`, and `IsReadyToSelect()` was `false`, so it left the unit blockers.
- On that turn, `WAKE` failed the real check, and a second auto-explore was allowed. The activity then read `HOLD`.
- On the next turn, the scout had 3 moves, and `IsReadyToSelect()` was still `false`. Its activity was `OPERATION` after one request, and `ACTIVITY_AWAKE` after the second request. It hadn't moved 5 seconds into the turn. In the `ACTIVITY_AWAKE` case, `WAKE` failed both checks.
- `UnitCommandTypes.CANCEL` passed both checks, and its request ended the auto-explore. `IsReadyToSelect()` was `true` after it, so the scout needed orders again.

## Method

Run each step through the tuner, and record the Lua state you ran it in. Steps 1 and 2 of [game-api.md](../../game-api.md#method) give a unit ID.

1. Call the loose check and then the real check, then request it. Read `UnitManager.GetActivityType(unit)` and the unit's moves before and after.
2. End the turn with the unit exploring. Then read `IsReadyToSelect()` and the checks for `WAKE` and `CANCEL`, and request `CANCEL`.

## Results

The bridge ran these steps in a single-player game.

- **`SentientSystems_UnitAction` for `explore` and `wake` on a scout.** Explore moved the scout and took it off the unit blockers. On the next turn, wake returned ok, and the scout was awake and on the unit blockers again. Run in `SentientSystemsCore_UI` on 2026-11-27.

Date checked: game files and running game on Windows on 2026-11-27.
