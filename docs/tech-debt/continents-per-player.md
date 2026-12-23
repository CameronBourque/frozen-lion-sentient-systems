# Continents of the local player

The `continents` section of an agent's state lists the continents that the local player has revealed, so an agent beside you learns of continents that only you have found.

This debt blocks no step before the [fog of war check](../roadmap/phase-4/fog-of-war-check.md), which needs it fixed. With one agent and no other person, the agent is the local player, so its list is right.

## Now

- `SentientSystems_GetContinentStates` in `packages/core/mod/Scripts/State/SentientSystemsCore_StateContinents.lua` takes no player. It keeps each continent for which `Map.GetVisibleContinentPlots(index)` returns a plot, and that call follows the local player.
- A test in a running game showed the wrong list, as [continents.md](../findings/state/continents.md#the-state) says.
- The `continent` of each tile is right, because `SentientSystems_GetTileStates` checks `PlayersVisibility[playerID]`.

## Proposal

Build the list from the `continent` values of the player's own tiles, which `SentientSystems_GetState` already reads. That needs no second walk over the map.

## Tasks

1. **The player's own continents.** In `SentientSystems_GetState`, read the tiles once, and pass them to `SentientSystems_GetContinentStates`. Keep each continent in `Map.GetContinentsInUse()` that a tile names, in the same order and with the same fields.

   Add a test in which the local player and the agent have revealed different continents. Update [continents.md](../findings/state/continents.md#the-state). Commit: `fix(core): list each agent's own continents`.

## Done when

An agent's `continents` list has the same indexes as its tiles while another player is the local player, in a Lua test and in a running game.
