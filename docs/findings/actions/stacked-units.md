# Stacked units

Status: open. A stacked military unit's checks, and the reason the core mod gives for them, are confirmed on the turn 74 autosave of the smoke test. Attacks and civilians are still open.

What the game's checks say about a unit that shares its tile with another of the player's units of its formation class.

The reason the core mod gives is in `SentientSystems_GetOrderFailure`, in `Scripts/Actions/SentientSystemsCore_ActionsUnitStances.lua`. The other unit orders are in [unit-orders/](unit-orders/README.md).

## Questions

1. Does a stacked unit fail an attack's checks too, and with which reason?
2. Do two civilians on the main layer block each other the same way, such as a builder and a settler? A great person stacked with embarked civilians failed its loose check, as [great-people.md](great-people.md) says, which fits.

## What we know now

- **How it happens.** Two units of one formation class can share a tile only until one moves. On turn 74 of the smoke test, a Crossbowman and a Heavy Chariot, both `FORMATION_CLASS_LAND_COMBAT`, stood in the city Kwila.
- **The awake unit takes no order but a move.** The Crossbowman was awake, and `UnitManager.CanStartOperation` was `false` for fortify, skip, alert, and sleep, both the loose check with `true` and the real one. Wake was `false` too. Moving it off the tile worked, and alert worked on the next tile.
- **The loose check fails as if the kind of unit couldn't.** The core mod reads a failed loose check as "This kind of unit can't …", so the agent got a reason it couldn't act on. It tried all four stances, and the fourth failure in a row ended turn 74 with force.
- **The other unit.** The Heavy Chariot wasn't awake. Alert and wake passed for it, so the core mod's reason for it is to wake it first.
- **Layers.** A Trader on the same tile could skip and sleep. Traders, spies, and religious units are on layers of their own, and share tiles freely. `Units.GetUnitsInPlot` lists only the main layer, as [attacks.md](attacks.md) says, so the core mod counts the units in that list, civilians included.
- **The core mod's check.** It runs after an order fails, for any kind of unit, once no tile hint explains the failure, and before the reasons that blame the unit. It leaves out `FORMATION_CLASS_AIR`, since air units share a city or a carrier by design.

## Method

1. Load a save where two of the player's military units of one class share a tile, such as the smoke test's turn 74 autosave.
2. In the core mod's UI state, for each unit in `Units.GetUnitsInPlotLayerID(x, y, MapLayers.ANY)`, print its `FormationClass`, its activity, and `UnitManager.CanStartOperation(unit, hash, nil, true)` for each stance.
3. Call `SentientSystems_UnitAction(0, unitID, "fortify")` for the awake unit, and compare its reason.

## Results

- **The turn 74 autosave.** The Crossbowman 2621452 failed every stance check, the Heavy Chariot 655365 passed alert, and the Trader 2490383 passed skip and sleep.
- **The reason, after the fix.** `SentientSystems_UnitAction` gave the Crossbowman's fortify and skip the shared tile reason, naming the Heavy Chariot 655365. The Heavy Chariot's fortify said to wake it first.
- **A unit on its own layer.** The Trader on the same tile, on the trade layer, was told it can't fortify, with no word of the tile.

Date checked: a running game on Windows on 2026-12-04.
