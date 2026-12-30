# Game facts

How the bridge reads the current turn, the player that an MCP client acts for, and a player's name, through `SentientSystems_GetGame()`. Part of the [core mod](README.md).

`SentientSystems_GetGame()` in `Scripts/SentientSystemsCore_Game.lua` returns JSON with three facts:

- `turn`, from `Game.GetCurrentGameTurn()`.
- `player`, the ID of the [player to act for](#player). A call with a player ID, `SentientSystems_GetGame(<playerID>)`, gives that player instead.
- `name`, that player's [name](#name).

The bridge reads it with `readGame(client)` in `src/game/game.ts`, through the [stash](json.md#stash), as it reads every other JSON.

The memory tools file each entry under the turn, the final metrics take the turn, and the tools served over HTTP take `player` and `name` as theirs. At the start of each agent's turn, the bridge reads the name of that agent.

## Player

- **With a [player list](../../architecture/agent-players.md#player-list).** It is the first agent on the list who is alive, whose turn is active, and who isn't [done](../../architecture/held-requests.md#agents-that-are-done). It is never you. An agent that is done counts too while it has the seat and a [session waits](lines/turns.md#session-signal) for its answer.
- **With no list.** It is the local player, from `Game.GetLocalPlayer()`, as [findings/game-api.md](../../../findings/game-api.md) describes. It doesn't wait for the [seat claim](../../architecture/agent-players.md#seat-claim), which only an action sets.

`player` and `name` are left out when there is no player, so a read of the turn still works. That is when no agent has a turn to play, or when the game's local player is negative, which is no player.

`currentPlayer(client)` in `src/mcp/player.ts` then fails, and each tool that needs a player returns its error.

## Name

`name` is the player's `GetNickName()`, or its leader's name in the game's language when that is empty.

The [agent players mod](../../agents/slot-type/agent-option.md#agents) names its agents, so theirs is never empty. An agent that plays your seat in a single-player game has the leader's name, because your seat has no name there.

## Decisions

| Decision | Reason |
| --- | --- |
| The turn and the player come through the stash, not from a `print` of the game call | Every read takes one path, with one error text and a schema. The stash adds a `SentientSystems_PrintPiece` request and a wait behind any read under way, and each turn reads these only once, at its start |
| Core picks the player, not the bridge | Core reads the player list and knows which agents are done. The bridge would need a copy of both |
| An agent that is done is skipped, though its turn is still active | Its end turn is held until you end yours. The client would otherwise never reach the next agent |
| An agent at its switch counts while a session waits | The round waits for its answer, and a client can answer only for the player it is given |
| One function returns every fact | They are small, and a reader that needs one takes it from the JSON, so each new fact needs no new call |
| The name comes from `GetNickName()`, not `GetPlayerName()` | In a single-player game, `GetPlayerName()` [gives the leader's name](../../../findings/tuner/player-names.md#in-a-single-player-game) even for a seat with a name of its own |
