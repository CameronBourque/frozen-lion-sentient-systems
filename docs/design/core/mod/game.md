# Game facts

How the bridge reads the current turn, the player that an MCP client acts for, a player's name, and the checkpoint ID, through `SentientSystems_GetGame()`. Part of the [core mod](README.md).

`SentientSystems_GetGame()` in `Scripts/SentientSystemsCore_Game.lua` returns JSON with these facts:

- `turn`, from `Game.GetCurrentGameTurn()`.
- `player`, the ID of the [player to act for](#player). A call with a player ID, `SentientSystems_GetGame(<playerID>)`, gives that player instead.
- `name`, that player's [name](#name).
- `checkpoint`, the [checkpoint ID](#checkpoint-id).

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

## Checkpoint ID

`checkpoint` is the ID that names the [agents' memory](../../memory.md#checkpoint-ids) for this point in the game. It is left out until the bridge writes the first one.

The bridge writes a new one with `SentientSystems_SetCheckpoint(<ID>)`, which returns JSON with `checkpoint`, the new ID, and `previous`, the one it replaced. `previous` is left out when the game had none.

The [gameplay script](README.md#gameplay-script) keeps the ID in the game property `SENTIENT_SYSTEMS_CHECKPOINT`, so every save made after the write holds it.

## Decisions

| Decision | Reason |
| --- | --- |
| The turn and the player come through the stash, not from a `print` of the game call | Every read takes one path, with one error text and a schema. The stash adds a `SentientSystems_PrintPiece` request and a wait behind any read under way, and each turn reads these only once, at its start |
| Core picks the player, not the bridge | Core reads the player list and knows which agents are done. The bridge would need a copy of both |
| An agent that is done is skipped, though its turn is still active | Its end turn is held until you end yours. The client would otherwise never reach the next agent |
| An agent at its switch counts while a session waits | The round waits for its answer, and a client can answer only for the player it is given |
| One function returns every fact | They are small, and a reader that needs one takes it from the JSON, so each new fact needs no new call |
| The write returns the ID it replaced | Two agents can end their turns at the same time. With a read before each write, both could name the same ID as the one before theirs |
| The gameplay script reads the ID too, though a UI state can | A UI state [reads the old value](../../../findings/game-api.md#game-properties-for-checkpoint-ids) right after a write |
| The name comes from `GetNickName()`, not `GetPlayerName()` | In a single-player game, `GetPlayerName()` [gives the leader's name](../../../findings/tuner/player-names.md#in-a-single-player-game) even for a seat with a name of its own |
