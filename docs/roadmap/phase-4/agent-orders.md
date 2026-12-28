# Agent orders beside you

Let agents act while you're the local player, without holding up your turn. Part of [phase 4](README.md).

Most orders [need no switch](../../findings/tuner/human-seats.md#what-we-know-now). An order that an agent gives after you end your turn [makes your turn active again](../../findings/tuner/early-turn-end.md#orders-after-the-end), and the round then waits for you.

## Tasks

1. **Your ended turn.** Have core tell the agent players mod when it has run an agent's action. When your turn becomes active again within 1.5 s of one, end it again.

   Leave your turn active when you cancel its end yourself, even while an agent acts. Both fire the same events, so first answer question 2 in [early-turn-end.md](../../findings/tuner/early-turn-end.md#questions).

   Commit: `feat: keep your turn ended while agents act`.
2. **MCP client.** The tools of an outside MCP client act for the local player, which is you in these games. In `src/mcp/player.ts`, use the local player only when it is an agent player, and otherwise the first agent player whose turn is active.

   With no list, keep the local player and the [seat claim](../../design/architecture.md#seat-claim).

   Commit: `fix(core): never play your seat for an MCP client`.

## Done when

You end your turn while two agents still act, and the round ends with no second click from you. When you cancel the end, your turn stays active. An MCP client in the same game plays an agent, not you.

## Record

- [design/architecture.md](../../design/architecture.md#held-requests): how core tells the agent players mod about an agent's action.
- [design/core/mcp-server/README.md](../../design/core/mcp-server/README.md): which player the tools act for.
- [findings/tuner/early-turn-end.md](../../findings/tuner/early-turn-end.md): how to tell your cancel from an agent's order.
