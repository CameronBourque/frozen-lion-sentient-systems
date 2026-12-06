# Stances

Status: confirmed. Tested in a running game.

The game calls the stances, wake, delete, and promote use, with the Lua state each runs in and where we found each call. Part of the [unit orders](README.md).

"Confirmed in files", "tested", and "used by civ6-mcp" mean what they mean in [game-api.md](../../game-api.md). The core mod's result format is in [design/core/mod/actions/README.md](../../../design/core/mod/actions/README.md).

## Questions

None open.

## What we know now

`UnitPanel.lua` lists the orders. Fortify, sleep, skip turn, alert, and heal are unit operations, and wake, delete, and promote are unit commands.

Confirmed in files. The panel checks an operation loosely first, with `CanStartOperation(unit, hash, nil, true)`, which fails only when the unit could never do it.

It then checks for real, with `CanStartOperation(unit, hash, nil, false, OperationResultsTypes.NO_TARGETS)`. Commands use `CanStartCommand(unit, command, true)` and then `(unit, command, false)`. Confirmed on Windows on 2026-11-04.

- `UnitOperationTypes` has no `SLEEP`, `SKIP_TURN`, or `HEAL`, so the value is nil and the check returns `false`. The panel reads each hash from `GameInfo.UnitOperations`, such as `UNITOPERATION_SLEEP`. `UnitOperationTypes.FORTIFY` and `ALERT` exist, and the hash from `GameInfo` matches them.
- The checks gave no failure reasons for these orders. `FAILURE_REASONS` was empty every time.
- `UnitManager.GetActivityType(unit)` returns `ActivityTypes.ACTIVITY_AWAKE`, `SLEEP`, `HOLD` (skip turn), `SENTRY` (fortified or on alert), or `OPERATION`. A unit that isn't awake refused fortify, sleep, and skip until `UnitCommandTypes.WAKE` ran. A unit on alert still accepted alert.
- Fortify made the unit's activity `OPERATION` with 0 fortify turns, and the unit refused wake and sleep until the turn changed. A trader on its route was `OPERATION` too, and refused every order.
- Sleep was allowed for an air unit and refused for land units that can fortify.
- `UnitManager.CanStartCommand(unit, UnitCommandTypes.PROMOTE, true, true)` returns the promotions in `UnitCommandResults.PROMOTIONS`.

  `RequestCommand(unit, PROMOTE, { [UnitCommandTypes.PARAM_PROMOTION_TYPE] = index })` took the promotion, with the `GameInfo.UnitPromotions` index. A second request for the same promotion found none to pick.
- `RequestCommand(unit, UnitCommandTypes.DELETE)` removed a knight at once, with no dialog. The UI asks "are you sure" in `OnPromptToDeleteUnit` first, and has no call to answer for it.

### Near an enemy

Confirmed on Windows on 2026-12-06, on the [MVP gate run](../../agent-runs/mvp-gate/README.md)'s turn 143 autosave:

- An awake unit failed the real check for alert while a visible enemy unit was within its sight range, 2 tiles, even a great admiral, a civilian. It passed the loose check. Units with the nearest enemy 3 or more tiles away passed both, and so did a unit already on alert.
- `Players[id]:GetDiplomacy():IsAtWarWith(id)` was `true` for the barbarians, player 63, and the free cities, player 62.
- A unit woken from alert by an enemy kept its fortify turns, 2 from `GetFortifyTurns()`, and failed both checks for skip. A cavalry moved one tile had 0 fortify turns, and passed both. A field cannon and a privateer awake with 0 fortify turns passed both.

## Method

Run each step through the tuner, and record the Lua state you ran it in. Steps 1 and 2 of [game-api.md](../../game-api.md#method) give a unit ID.

1. For each order, call the loose check and then the real check, then request it. Read `UnitManager.GetActivityType(unit)` and the unit's moves before and after.
2. For alert and skip near an enemy, read each unit's checks, its fortify turns, and the distance to the nearest visible unit of a player at war. Move a unit with fortify turns one tile, and read its checks again.

## Results

The bridge ran these steps in a single-player game.

- **`SentientSystems_UnitAction` for fortify, skip, wake, promote, and delete on a knight and a caravel.** Each took effect. Delete removed the knight. Run in `SentientSystemsCore_UI` on 2026-11-04.

Date checked: game files on 2026-10-16 and 2026-10-23. Running game on Windows on 2026-11-04, and on 2026-12-06 for alert and skip near an enemy.
