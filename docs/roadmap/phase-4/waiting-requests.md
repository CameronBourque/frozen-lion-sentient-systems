# Requests that wait for an agent

Let each agent answer the AI requests and deals that wait for it, at its switch. Part of [phase 4](README.md).

What waits is in [human-seat-requests.md](../../findings/actions/diplomacy/human-seat-requests.md), and how it opens is in [opening-requests.md](../../findings/actions/diplomacy/opening-requests.md). The rules are in [deals-and-wars.md](../../design/agents/deals-and-wars.md#what-an-ai-sends-an-agent).

The mod opens nothing until the last task, because an open request stops the round until something answers it.

## Tasks

1. **Leader screens.** Done. Your leader screen [skips an agent's statements](../../design/agents/cover-and-spectator.md#leader-screen). Commit: `feat(agents): keep an agent's leader screens off your screen`.
2. **Your open screen.** Done. An agent [keeps playing](../../design/core/mod/actions/README.md#answer-a-leader-screen-first) while you write it a deal. Commit: `fix(core): let an agent play while your deal screen is open`.
3. **Signal.** Print `AGENT_SESSION` for an agent that is [done](../../design/architecture.md#agents-that-are-done), also in the resync, though its turn is still active at its switch. Commit: `fix(core): signal a session at an agent's switch`.
4. **Answer.** In the bridge, keep a session signal that comes while a turn is ending, and play it after that turn. When an answer turn reaches a limit or the run stops, close the open sessions with no answer. A limit then no longer stops the run.

   Commit: `feat(core): answer waiting requests before the turn ends`.
5. **Open.** In `SentientSystems_EndAgentTurns()`, open the next waiting request of the agent in the seat, one at a time. Send its held requests and its end turn only when no session is open and no request waits.

   Remember each notification that it tried, because [a withdrawn deal](../../findings/actions/diplomacy/opening-requests.md#when-nothing-waits-for-an-answer) opens nothing and stays on the list. Commit: `feat(agents): open an agent's waiting requests at its switch`.

## Done when

In one round, an agent answers a troop warning from an AI and a deal from you, and no leader screen opens for you. A round in which the model doesn't answer still ends, and so does one in which the run stops during an answer.

## Record

- [design/agents/deals-and-wars.md](../../design/agents/deals-and-wars.md#what-an-ai-sends-an-agent): the limit on an answer, and what closes a session.
- [design/agents/turn-loop/turn-ends.md](../../design/agents/turn-loop/turn-ends.md#order-of-the-switches): the requests in the order of the switches.
- [design/agents/turn-loop/answer-turns.md](../../design/agents/turn-loop/answer-turns.md): the answer turn at a switch, and what a limit does.
- [design/core/mod/lines.md](../../design/core/mod/lines.md#session-signal): when `AGENT_SESSION` prints for an agent beside you.
