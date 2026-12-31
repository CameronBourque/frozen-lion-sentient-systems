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

`checkpoint` is the ID that the game's next save takes, which names the [agents' memory](../../memory.md#checkpoint-ids) of that moment. It is left out when the core mod couldn't write one.

`Scripts/SentientSystemsCore_Checkpoints.lua` makes the IDs. The game gets a new one at these times:

- **As the UI script loads,** in a new game and after a load. A loaded autosave [can autosave again at once](../../../findings/lua/save-ids.md#at-a-load), and that save then has an ID of its own.
- **When `Events.SaveComplete` reports a save that worked.** One that failed leaves the ID for the next save.
- **When `Events.TeamVictory` reports a win.** The win uses up the ID as a save does, so what you play after it has another. The defeat of a player uses none.

An ID is a UUID of version 8, the version for a layout of one's own. It starts with the time in seconds, and the rest is random.

The [gameplay script](README.md#gameplay-script) keeps the ID in the game property `SENTIENT_SYSTEMS_CHECKPOINT`, which goes into each save. When the write fails, the core mod [prints the error](lines/errors.md), and the game goes on.

After each save that worked, the core mod prints the [save line](lines/README.md#save-line), and after a win, the [game over line](lines/load-and-end.md#game-over-lines). `SentientSystems_GetCheckpoints()` returns JSON for a bridge that wasn't connected at the time:

- `loaded`, the ID of the save that was loaded. It is left out in a new game, and for a save with none.
- `saves`, the IDs of the saves and the wins since the load, oldest first.
- `next`, the ID that the next save takes, the same as `checkpoint`.
- `snapshot`, the ID of the last save or win with a [memory snapshot](../../memory.md#snapshots). It is left out when none has one.
- `folder`, the full path of the folder for the [memory snapshots](../../memory.md#snapshots). It is left out when the game gives no path for its saves.

The list is in the UI script's Lua state, so each load starts it again.

After each snapshot or restore, the bridge calls `SentientSystems_KeepSnapshot(<ID>)`. It keeps the ID in the game property `SENTIENT_SYSTEMS_SNAPSHOT`, which goes into the next save. It ignores an ID that is neither `loaded` nor in `saves`, because a load can come between the snapshot and the call.

The game gives [the path of `Saves/Single`](../../../findings/lua/save-screens.md#the-folders-path), and the snapshots' folder is beside it. A game of the agent players mod gives the same path, so every kind of game shares the folder.

## Decisions

| Decision | Reason |
| --- | --- |
| The turn and the player come through the stash, not from a `print` of the game call | Every read takes one path, with one error text and a schema. The stash adds a `SentientSystems_PrintPiece` request and a wait behind any read under way, and each turn reads these only once, at its start |
| Core picks the player, not the bridge | Core reads the player list and knows which agents are done. The bridge would need a copy of both |
| An agent that is done is skipped, though its turn is still active | Its end turn is held until you end yours. The client would otherwise never reach the next agent |
| An agent at its switch counts while a session waits | The round waits for its answer, and a client can answer only for the player it is given |
| One function returns every fact | They are small, and a reader that needs one takes it from the JSON, so each new fact needs no new call |
| An ID starts with the time | The game's random numbers [can repeat after a load](../../../findings/lua/save-ids.md#what-an-id-can-be-made-from), so random numbers alone could give two saves one ID |
| A line for each save, and a call for the list | The line comes as the save is done. A bridge that connects later has missed the lines, and the list can grow too long for one |
| Core works out the snapshots' folder itself, though the agent players mod has a like function for its saves | That mod needs its own at the main menu, where core isn't loaded |
| The gameplay script reads the ID too, though a UI state can | A UI state [reads the old value](../../../findings/game-api.md#game-properties-for-checkpoint-ids) right after a write |
| The name comes from `GetNickName()`, not `GetPlayerName()` | In a single-player game, `GetPlayerName()` [gives the leader's name](../../../findings/tuner/player-names.md#in-a-single-player-game) even for a seat with a name of its own |
