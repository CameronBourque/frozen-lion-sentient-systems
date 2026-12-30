# Requests that wait for an agent

Let each agent answer the AI requests and deals that wait for it, at its switch. Part of [phase 4](README.md).

What waits is in [human-seat-requests.md](../../findings/actions/diplomacy/human-seat-requests.md), and how it opens is in [opening-requests.md](../../findings/actions/diplomacy/opening-requests.md). The rules are in [deals-and-wars.md](../../design/agents/deals-and-wars.md#what-an-ai-sends-an-agent).

The last task opens the requests, because an open request stops the round until something answers it.

## Tasks

1. **Leader screens.** Done. Your leader screen [skips an agent's statements](../../design/agents/cover-and-spectator.md#leader-screen). Commit: `feat(agents): keep an agent's leader screens off your screen`.
2. **Your open screen.** Done. An agent [keeps playing](../../design/core/mod/actions/README.md#answer-a-leader-screen-first) while you write it a deal. Commit: `fix(core): let an agent play while your deal screen is open`.
3. **Signal.** Done. Core [signals a session](../../design/core/mod/lines.md#session-signal) that opens at an agent's switch. Commit: `fix(core): signal a session at an agent's switch`.
4. **Answer.** Done. The bridge keeps a session signal that comes while a turn is ending, and [closes what gets no answer](../../design/agents/turn-loop/answer-turns.md#with-no-answer). Commit: `feat(core): answer waiting requests before the turn ends`.
5. **MCP client's player.** Done. An MCP client [plays the agent](../../design/core/mod/game.md#player) whose request is open at its switch. Commit: `feat(core): let an MCP client answer at an agent's switch`.
6. **Claim.** Done. Core tells the agent players mod [whether anything plays the agents](../../design/architecture.md#seat-claim), and signals a session already open at a switch. Commit: `feat(core): share the seat claim with the agent players mod`.
7. **Open.** Done. The agent players mod [opens each waiting request](../../design/agents/turn-loop/turn-ends.md#waiting-requests) at its agent's switch. Commit: `feat(agents): open an agent's waiting requests at its switch`.

## Done when

In one round, an agent answers a troop warning from an AI and a deal from you, and no leader screen opens for you. A round in which the model doesn't answer still ends, and so does one in which the run stops during an answer.

## Record

- [design/agents/deals-and-wars.md](../../design/agents/deals-and-wars.md#what-an-ai-sends-an-agent): the limit on an answer, and what closes a session.
- [design/agents/turn-loop/turn-ends.md](../../design/agents/turn-loop/turn-ends.md#order-of-the-switches): the requests in the order of the switches.
- [design/agents/turn-loop/answer-turns.md](../../design/agents/turn-loop/answer-turns.md): the answer turn at a switch, and what a limit does.
