# Game facts

How the bridge reads the current turn and the player that an MCP client acts for, through `SentientSystems_GetGame()`. Part of the [core mod](README.md).

`SentientSystems_GetGame()` in `Scripts/SentientSystemsCore_Game.lua` returns JSON with `turn`, from `Game.GetCurrentGameTurn()`, and `player`, the ID of the [player to act for](#player).

The bridge reads it with `readGame(client)` in `src/game/game.ts`, through the [stash](json.md#stash), as it reads every other JSON. The memory tools file each entry under the turn, the final metrics take the turn, and the tools served over HTTP take `player` as theirs.

## Player

- **With a [player list](../../architecture.md#player-list).** It is the first agent on the list who is alive, whose turn is active, and who isn't [done](../../architecture.md#agents-that-are-done). It is never you.
- **With no list.** It is the local player, from `Game.GetLocalPlayer()`, as [findings/game-api.md](../../../findings/game-api.md) describes. It doesn't wait for the [seat claim](../../architecture.md#seat-claim), which only an action sets.

`player` is left out when there is none, so a read of the turn still works. That is when no agent has a turn to play, or when the game's local player is negative, which is no player. `currentPlayer(client)` in `src/mcp/player.ts` then fails, and each tool that needs a player returns its error.

## Decisions

| Decision | Reason |
| --- | --- |
| The turn and the player come through the stash, not from a `print` of the game call | Every read takes one path, with one error text and a schema. The stash adds a `SentientSystems_PrintPiece` request and a wait behind any read under way, and no turn's hot path reads these |
| Core picks the player, not the bridge | Core reads the player list and knows which agents are done. The bridge would need a copy of both |
| An agent that is done is skipped, though its turn is still active | Its end turn is held until you end yours. The client would otherwise never reach the next agent |
| One function returns both facts | They are small, and a reader that needs one takes it from the JSON, so each new fact needs no new call |
