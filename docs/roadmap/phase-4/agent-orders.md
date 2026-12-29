# Agent orders beside you

Let agents act while you're the local player, without holding up your turn. Part of [phase 4](README.md).

Most orders [need no switch](../../findings/tuner/human-seats.md#what-we-know-now). An order that an agent gives after you end your turn [makes your turn active again](../../findings/tuner/early-turn-end.md#orders-after-the-end), and the round then waits for you.

The agent players mod already [ends it again](../../design/agents/turn-loop/turn-ends.md#a-turn-that-begins-again) while the switches go on. Before them it leaves your turn alone. Only your cancel [sends a request from the turn panel](../../findings/tuner/early-turn-end.md#your-cancel-and-an-agents-order), so a script in that panel can tell it from an agent's order.

## Tasks

1. **Your ended turn.** Replace the `ActionPanel` script in the agent players mod, for games from the lobby only, as [the test did](../../findings/tuner/early-turn-end.md#method). When your turn begins again in the round you ended, and you didn't cancel, end it again.

   Use one rule before and during the switches. Leave your turn active in a [World Congress session](../../design/agents/turn-loop/turn-ends.md#a-world-congress-session), which is a new round.

   Commit: `feat(agents): keep your turn ended while agents act`.
2. **MCP client.** The tools of an outside MCP client act for the local player, which is you in these games. Have `SentientSystems_GetGame()` return the player to act for, and use it in `src/mcp/player.ts`.

   With a player list, that is the first agent player whose turn is active and who isn't [done](../../design/architecture.md#agents-that-are-done). An agent's turn stays active after its end turn is held, so without the second check the client never reaches the next agent. With no such agent, the tools return an error.

   With no list, keep the local player and the [seat claim](../../design/architecture.md#seat-claim).

   Commit: `fix(core): never play your seat for an MCP client`.
3. **Game.** Play the checks below with you and two agents from the lobby. Commit: `docs: record agent orders beside you`.

## Done when

You end your turn while two agents still act, and the round ends with no second click from you. When you cancel the end, your turn stays active, even while an agent acts. You can still vote in a World Congress session.

An MCP client in the same game plays each agent in turn, and never you.

## Record

- [design/agents/turn-loop/turn-ends.md](../../design/agents/turn-loop/turn-ends.md#a-turn-that-begins-again): when your turn is ended again, and how the mod sees your cancel.
- [design/core/mcp-server/README.md](../../design/core/mcp-server/README.md) and [design/core/mod/game.md](../../design/core/mod/game.md): which player the tools act for.
