# Fog of war check

Check that each agent's state holds only what its own player can see. Part of [phase 4](README.md).

What a player knows about each tile is in [tile-visibility.md](../../findings/state/tile-visibility.md). In the core mod's state, an agent's visibility is [stale until a switch to it](../../findings/tuner/agent-reads.md#visibility), so compare with `PlayersVisibility` in `GameCore_Tuner`.

## Tasks

1. **Tiles.** In a game with two agents, compare each agent's tile rows to `PlayersVisibility` for its player, for revealed, visible, and fogged tiles. Commit: `docs: check each agent's tiles against its visibility`.
2. **Rivals.** Check that each agent's state lists only the units, cities, and rivals that its player can see or has met. Commit: `docs: check each agent's rivals against its visibility`.

A fix that a task needs goes in its own `fix:` pull request first.

## Done when

Neither agent's state holds a tile, unit, city, or rival that its player can't see or hasn't met.

## Record

- [findings/state/tile-visibility.md](../../findings/state/tile-visibility.md): the check for two agents, with its method and results.
