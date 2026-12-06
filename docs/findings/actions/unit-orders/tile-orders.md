# Orders on the unit's tile

Status: open. Tested in a running game, but excavate's failure reasons aren't known.

The game calls found city, build improvement, pillage, and excavate use, and the reasons their checks give. Part of the [unit orders](README.md).

"Confirmed in files" means what it means in [game-api.md](../../game-api.md). The core mod's result format is in [design/core/mod/actions/README.md](../../../design/core/mod/actions/README.md).

## Questions

1. Why does excavate fail on an antiquity site? The site may be in another civ's land without open borders, or the archaeologist's home museum may be full. Neither was tested, and the check gave no reasons.

## What we know now

Found city, build improvement, and pillage all act on the tile the unit stands on, as `UnitPanel.lua` does. Confirmed in files. Confirmed on Windows on 2026-11-04:

- The game gives no failure reasons. `FAILURE_REASONS` was empty for a settler next to a city, for an improvement the builder couldn't build, and for a knight on a tile with nothing to pillage, whichever form of the check we used.
- The loose check, `CanStartOperation(unit, hash, nil, true)`, depends on the tile and the unit's moves, not only on the kind of unit. A knight on its own farm and a builder with no moves both failed it. So the kind of unit comes from `GameInfo.Units`: `FoundCity`, `BuildCharges`, and `Combat`.
- Found city is refused within `GlobalParameters.CITY_MIN_RANGE` (3) tiles of a city. A settler 3 tiles from a city was refused, and one 4 tiles away was allowed. It was allowed on a tile nobody owns.

  A settler moved there founded a city with `RequestOperation(unit, FOUND_CITY)`. The UI asks for confirmation first when a feature would be removed, which has no call to answer.
- `CanStartOperation(unit, BUILD_IMPROVEMENT, nil, { X, Y }, true)` returns, in `UnitOperationResults.IMPROVEMENTS`, every improvement index the unit might build, 18 for a builder. Adding `PARAM_IMPROVEMENT_TYPE` to the parameters checks one for real.

  A builder on plains hills could build a farm, a mine, an alcazar, and a wind farm. The check accepts the index and the hash. The panel requests with the hash, and the request started a farm.
- A builder in a city center can build nothing, and neither can a sleeping builder, until it wakes. A builder that has started a job has no moves left.
- Pillage was allowed for a knight on an unpillaged improvement in the territory of a player at war, and refused on the player's own farm. After the request, the improvement was pillaged and the check refused a second pillage.
- Pillaging a road is `UNITOPERATION_PILLAGE_ROUTE`, which the game's text calls "Pillage Road", a separate order from `UNITOPERATION_PILLAGE`. Confirmed on Windows on 2026-11-06 for a knight in the territory of a player at war:

  - On a road with no improvement, or with a pillaged one, `PILLAGE` was refused and `PILLAGE_ROUTE` allowed.
  - On a road with an intact improvement, both were allowed.
  - On a district, `PILLAGE` was allowed and `PILLAGE_ROUTE` was refused.

    A district comes with its road, as the player reports, so the road is part of the district and the district's pillage takes it. A railroad under a district may differ, and that was not tested.
- A pillage takes `GlobalParameters.PILLAGE_MOVEMENT_COST`, 3 moves. A knight with 3 moves could, and one with 2 couldn't. `PILLAGE_ADVANCED_MOVEMENT_COST` is 1, for a unit with the advanced pillaging modifier. A Cavalry, a light cavalry unit, did not have it with 1 move left.
- Units placed with `GameCore_Tuner`'s `UnitManager.InitUnit` take these orders like any other.
- Excavate is `UNITOPERATION_EXCAVATE`, which the game's text calls "Excavate Artifact", for a unit whose row in `GameInfo.Units` has `ExtractsArtifacts`. Confirmed on Windows on 2026-12-06, with a sleeping archaeologist with 5 moves on an antiquity site in its own land:

  - The loose check and the real check passed while it slept.
  - `RequestOperation(unit, hash)` dug at once. The site was gone, the archaeologist had 0 moves, and `GetNextExtractingArchaeologist()` gave it, so the [artifacts choice](../../choices/artifacts.md) listed the dig.
  - Afterward both checks failed, with nothing in the results.
  - `GetActionCharges()` was 0. The unit has `GetArchaeologyHomeCity`, so its home museum may limit the digs rather than charges, which is untested.

## Method

Run each step through the tuner, and record the Lua state you ran it in. Steps 1 and 2 of [game-api.md](../../game-api.md#method) give a unit ID.

1. Call the check and the request for found city, build improvement, pillage, and excavate with the unit on a tile that allows the order and on one that doesn't, and print `FAILURE_REASONS`.

## Results

The bridge ran these steps in a single-player game.

- **`SentientSystems_UnitAction` for `improve`, `found_city`, and `pillage`.** A farm was started, a city was founded, and an enemy improvement was pillaged. The reasons came from the checks in the Lua. Run in `SentientSystemsCore_UI` on 2026-11-04.
- **`SentientSystems_UnitAction` for `pillage` on roads.** A knight on a road with no improvement pillaged the road, spending 3 moves.

  On a road with an intact improvement it pillaged the improvement first. With 1 move left it was refused, and with full moves again it pillaged the road. The next request said "Nothing on the tile is left to pillage.". Run in `SentientSystemsCore_UI` on 2026-11-06.
- **`SentientSystems_UnitAction` for `excavate` on a sleeping archaeologist on an antiquity site.** It dug the site, and the `artifacts` choice listed the dig. A second order said "The unit has no moves left.". Run in `SentientSystemsCore_UI` on 2026-12-06.

Date checked: game files on 2026-10-16 and 2026-10-23. Running game on Windows on 2026-11-04, on 2026-11-06 for pillaging roads, and on 2026-12-06 for excavate.
