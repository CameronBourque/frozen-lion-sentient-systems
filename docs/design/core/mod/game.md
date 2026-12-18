# Game facts

How the bridge reads the current turn and the local player, through `SentientSystems_GetGame()`. Part of the [core mod](README.md).

`SentientSystems_GetGame()` in `Scripts/SentientSystemsCore_Game.lua` returns JSON with `turn`, from `Game.GetCurrentGameTurn()`, and `localPlayer`, from `Game.GetLocalPlayer()`, as [findings/game-api.md](../../../findings/game-api.md) describes.

The bridge reads it with `readGame(client)` in `src/game/game.ts`, through the [stash](json.md#stash), as it reads every other JSON. The memory tools file each entry under the turn, the final metrics take the turn, and the tools served over HTTP take the local player as theirs.

`localPlayer` keeps whatever the game gives, so a read of the turn works with any local player. `localPlayer(client)` in `src/mcp/player.ts` fails on a negative one, which is no player.

## Decisions

| Decision | Reason |
| --- | --- |
| The turn and the local player come through the stash, not from a `print` of the game call | Every read takes one path, with one error text and a schema. The stash adds a `SentientSystems_PrintPiece` request and a wait behind any read under way, and no turn's hot path reads these |
| One function returns both facts | They are small, and a reader that needs one takes it from the JSON, so each new fact needs no new call |
