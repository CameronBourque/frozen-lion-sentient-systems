# Agent orders beside you

Let agents act while you're the local player, without holding up your turn. Part of [phase 4](README.md).

Most orders [need no switch](../../findings/tuner/human-seats.md#what-we-know-now). An order that an agent gives after you end your turn [makes your turn active again](../../findings/tuner/early-turn-end.md#orders-after-the-end), and the round then waits for you.

The agent players mod now [ends it again](../../design/agents/turn-loop/turn-ends.md#your-turn), unless you cancelled. That [passed](../../findings/tuner/early-turn-end.md#your-turn-ended-again-by-the-mod) with orders given by a script.

The tools of an outside MCP client act for [the agents, one after the other](../../design/core/mod/game.md#player), and never for you. That passed over HTTP on Windows, 2026-12-29, with calls from a script, for both agents on turns 3 and 4.

## Tasks

1. **Game.** Play the checks below with you and two agents from the lobby. Also check these, which the script didn't cover:

   - A World Congress session where an agent votes after you.
   - A queued move of yours that stops short as you end your turn.
   - Dynamic turns, and one at a time.

   Commit: `docs: record agent orders beside you`.

## Done when

You end your turn while two agents still act, and the round ends with no second click from you. When you cancel the end, your turn stays active, even while an agent acts. You can still vote in a World Congress session.

An MCP client in the same game plays each agent in turn, and never you.

## Record

- [findings/tuner/early-turn-end.md](../../findings/tuner/early-turn-end.md#your-turn-ended-again-by-the-mod): the checks in the game.
