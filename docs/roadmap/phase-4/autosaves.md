# Autosaves

Write the autosaves of the mod's games to their own folder, and turn the game's autosave off in those games only. Part of [phase 4](README.md).

The design is in [game-modes.md](../../design/agents/slot-type/game-modes.md#saves), and the calls are in [autosaves.md](../../findings/tuner/autosaves.md#method).

## Tasks

1. **Autosave.** Save to `auto` in the mod's folder when your turn begins, as often as the player's `AutoSaveFrequency` says. Put the game seed and the turn in the name, so that a second game doesn't write over the first.

   Delete that game's oldest files past the player's `AutoSaveKeepCount`, and list the folder in the lobby's **Load**. Commit: `feat(agents): autosave the mod's games`.
2. **Switch.** Turn the game's autosave off in the mod's games, and put the player's setting back on every way out. Add Lua tests for a normal setting, one that is off already, and one that a crash left off. Commit: `feat(agents): turn off the game's autosave in the mod's games`.

## Done when

A game from the lobby writes only the mod's autosaves, and one of them loads from the lobby. An ordinary game played next writes the game's own autosaves, with the player's setting unchanged.

## Record

- [findings/tuner/autosaves.md](../../findings/tuner/autosaves.md#questions): how long an autosave holds up a late game, if a late game was played.
- [design/agents/slot-type/game-modes.md](../../design/agents/slot-type/game-modes.md#saves): the autosaves as built.
