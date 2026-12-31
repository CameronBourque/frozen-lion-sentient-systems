# Phase 4: fog of war

The done step of [phase 4](../README.md) that checks what an agent gets against what its player can see. Part of the [done steps](README.md).

## Fog of war check

Pull request: fix(core): hide unmet players from an agent's state.

Each player's state and choices hold only what the player's own screens would show. The fix hides the IDs of unmet players in relationships, religion, the World Congress, and emergencies.

The checks ran on Windows on 2026-12-30, on two saves of a 12-civ game on turns 110 to 112. Players 1 and 2 were read with player 0 as the local player.

- **Tiles.** Every tile matched the game in 10 reads, also after a new scout moved.
- **Rivals.** Every city and unit was on a tile that the player could see, and no unmet player's ID or name showed where the game hides it.
- **World Congress.** Unmet targets and voters were hidden in both kinds of session and in the results, and votes on the World's Fair counted.
- **Emergencies.** An unmet member was hidden.
- **Not tested.** Turns that an agent plays, since the saves are older than the agents mod, and an emergency against an unmet target. The game listed none, so only the automated tests cover it.

Where the results live:

- The check, with its method, is in [findings/state/fog-of-war.md](../../../findings/state/fog-of-war.md).
- The sessions are in [world-congress.md](../../../findings/choices/world-congress.md#results), and the emergencies are in [emergencies.md](../../../findings/choices/emergencies.md#results).
