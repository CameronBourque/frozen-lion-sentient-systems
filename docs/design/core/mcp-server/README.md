# MCP server

How the bridge serves its tools over MCP: one server, reached in process by the agent loop and over local HTTP by outside clients. Part of the [bridge](../bridge/README.md).

| File | Covers |
| --- | --- |
| [tools.md](tools.md) | The state, action, and memory tools, their results, and how each call is logged |
| [transports.md](transports.md) | How the agent loop reaches the server in process, and outside clients over local HTTP while the connection is MCP |
| [configuration.md](configuration.md) | The text a user pastes into an MCP client to reach the server, in each file type and shape that clients read |

`createServer(context)` in `src/mcp/server.ts` builds the server with `@modelcontextprotocol/server`, the v2 MCP SDK. The server's name is `sentient-systems`, and its version is the bridge's. The context holds the [game client](../bridge/game-client.md), the player source, and the memory source.

- **Player.** Every tool acts for the player that the context's `player` function returns, and the tools log that player's name. No tool takes a player ID, so a model can't read or act for another civ.

  Over HTTP, `currentPlayer(client)` in `src/mcp/player.ts` reads the [player to act for](../mod/game.md#player) and its name from `SentientSystems_GetGame()` on each call, so a load of another save needs nothing more.

  In a game with agents beside you, one client plays each agent in turn, and never you. Once it ends an agent's turn, its next call acts for the next agent, so a memory tool called after `end_turn` writes to that agent's files.

  When every agent has ended its turn, the tools return an error until the next turn.

  In single player the agent plays the human slot, as [game-modes.md](../../agents/slot-type/game-modes.md) says. For agents in computer slots, the agent loop builds one in-process server per agent, each with a source that returns that agent's player.
- **Seat claim.** Over HTTP, each action sets the [seat claim](../../architecture/agent-players.md#seat-claim) before it runs, through the context's `claimSeat`. State tools and memory tools don't, so a client that only advises leaves your popups open.

  A claim that fails logs a `seat_claim_failed` warning, and the action still runs. The server clears the claim when it [closes](transports.md), if an action set it. The in-process servers have no `claimSeat`, because the [run](../bridge-window/control/runs.md#start-and-stop) sets the claim.

## Decisions

| Decision | Reason |
| --- | --- |
| The v2 MCP SDK, with its Node adapter | The v2 server package depends only on `zod`. The adapter turns `node:http` requests into the web requests the SDK reads, and has the localhost Host and Origin checks |
| The server, not each tool, holds the player | A model can't name another player, and the calls cost no tokens for a player ID. An agent per computer slot gets its own server with the same tools |
| One client plays the agents one after the other, in the order of the player list | The tools take no player ID, and a client doesn't say which agent it is. The end turn is the one point where an agent has nothing left to do |
| Every action sets the seat claim, not only the first | A load or a reconnect clears the claim, and the server doesn't hear of either. One short call before each action needs no state to keep in step with the game |
