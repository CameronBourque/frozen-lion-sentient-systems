# Game settings in the lobby

Choose the leaders, the map, and the other game settings in the lobby, and make it look like the game's own setup screens. Part of [phase 4](README.md).

The settings and the calls that write them are in [game-setup.md](../../findings/lua/front-end/game-setup.md#what-we-know-now). Until this step, a game from the lobby starts with the game's defaults.

## Tasks

1. **Leaders.** Add a leader choice to each seat, with **Random**. Set it with `GetPlayerParameters(id)`, as the game's own setup does. Commit: `feat(agents): choose leaders in the lobby`.
2. **Game settings.** Add the ruleset, map, map size, game speed, difficulty, and city-state count. Read their choices from the game's setup parameters, so that a mod's maps and leaders show too.

   The map size sets how many seats the lobby offers. Commit: `feat(agents): choose the game settings in the lobby`.
3. **Look.** Lay out the lobby like the game's own screens, with the game's styles and icons. The lobby stays a screen of the mod's own, because the game's screens [can't offer **Agent**](../../findings/lua/setup-screen/slot-options.md) with data alone.
   - Lay out each seat like a player's row in `StagingRoom.xml`, with its player type, player color, civ icon, and leader portrait.
   - Lay out the game settings like the ones in `AdvancedSetup.xml`.

   Commit: `feat(agents): match the lobby to the game's setup screens`.

## Done when

A game starts with the leaders, the map, the size, the speed, and the difficulty that the lobby shows. Beside the game's staging room, the lobby's seats show the same parts in the same style.

## Record

- [design/agents/slot-type/agent-option.md](../../design/agents/slot-type/agent-option.md): what the lobby sets, and which of the game's screens it looks like.
