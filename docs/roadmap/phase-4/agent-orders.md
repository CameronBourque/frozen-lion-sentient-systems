# Agent orders beside you

Let agents act while you're the local player, without holding up your turn. Part of [phase 4](README.md).

Most orders [need no switch](../../findings/tuner/human-seats.md#what-we-know-now). An order that an agent gives after you end your turn [makes your turn active again](../../findings/tuner/early-turn-end.md#orders-after-the-end), and the round then waits for you.

The agent players mod now [ends it again](../../design/agents/turn-loop/turn-ends.md#your-turn), unless you cancelled. That [passed](../../findings/tuner/early-turn-end.md#your-turn-ended-again-by-the-mod) with orders given by a script.

## Tasks

1. **MCP client.** The tools of an outside MCP client act for the local player, which is you in these games. Have `SentientSystems_GetGame()` return the player to act for, and use it in `src/mcp/player.ts`.

   With a player list, that is the first agent player whose turn is active and who isn't [done](../../design/architecture.md#agents-that-are-done). An agent's turn stays active after its end turn is held, so without the second check the client never reaches the next agent. With no such agent, the tools return an error.

   With no list, keep the local player and the [seat claim](../../design/architecture.md#seat-claim).

   Commit: `fix(core): never play your seat for an MCP client`.
2. **Game.** Play the checks below with you and two agents from the lobby. Also check these, which the script didn't cover:

   - A World Congress session where an agent votes after you.
   - A queued move of yours that stops short as you end your turn.
   - Dynamic turns, and one at a time.

   Commit: `docs: record agent orders beside you`.

## Done when

You end your turn while two agents still act, and the round ends with no second click from you. When you cancel the end, your turn stays active, even while an agent acts. You can still vote in a World Congress session.

An MCP client in the same game plays each agent in turn, and never you.

## Record

- [design/core/mcp-server/README.md](../../design/core/mcp-server/README.md) and [design/core/mod/game.md](../../design/core/mod/game.md): which player the tools act for.
- [findings/tuner/early-turn-end.md](../../findings/tuner/early-turn-end.md#your-turn-ended-again-by-the-mod): the checks in the game.
