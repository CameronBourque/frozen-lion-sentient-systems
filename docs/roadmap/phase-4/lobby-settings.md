# Game settings in the lobby

Choose the leaders, the map, and the other game settings in the lobby. Part of [phase 4](README.md).

The settings and the calls that write them are in [game-setup.md](../../findings/lua/front-end/game-setup.md#what-we-know-now). Until this step, a game from the lobby starts with the game's defaults.

## Tasks

1. **Leaders.** Add a leader choice to each seat, with **Random**. Set it with `GetPlayerParameters(id)`, as the game's own setup does. Commit: `feat(agents): choose leaders in the lobby`.
2. **Game settings.** Add the ruleset, map, map size, game speed, difficulty, and city-state count. Read their choices from the game's setup parameters, so that a mod's maps and leaders show too.

   The map size sets how many seats the lobby offers. Commit: `feat(agents): choose the game settings in the lobby`.

## Done when

A game starts with the leaders, the map, the size, the speed, and the difficulty that the lobby shows.

## Record

- [design/agents/slot-type.md](../../design/agents/slot-type.md): what the lobby sets.
