# Requests that wait for an agent

Let each agent answer the AI requests and deals that wait for it, at its switch. Part of [phase 4](README.md).

What waits, and how it opens, is in [human-seat-requests.md](../../findings/actions/diplomacy/human-seat-requests.md). The rules are in [deals-and-wars.md](../../design/agents/deals-and-wars.md#what-an-ai-sends-an-agent).

## Tasks

1. **Open.** After the switch to an agent, open each waiting request and each deal, one at a time. Send its held requests only after the last one closes. Commit: `feat(agents): open an agent's waiting requests at its switch`.
2. **Leader screen.** Keep the leader screen closed for you while an agent answers, with the change to the two diplomacy views in [between-human-seats.md](../../findings/actions/diplomacy/between-human-seats.md#method).

   `DiplomacyDealView.lua` loads files by prefix, and `DiplomacyActionView.lua` has to be replaced with a file that includes it. Commit: `feat(agents): keep an agent's leader screens off your screen`.
3. **Answer.** Check that `AGENT_SESSION` prints for each one, that the agent answers it through the tools, and that the round goes on. When the model gives no answer before the bridge's limit, close the session with no answer. Commit: `feat(core): answer waiting requests before the turn ends`.

## Done when

In one round, an agent answers a troop warning from an AI and a deal from you, and no leader screen opens for you. A round in which the model doesn't answer still ends.

## Record

- [design/agents/deals-and-wars.md](../../design/agents/deals-and-wars.md#what-an-ai-sends-an-agent): the limit on an answer, and what closes a session.
- [design/core/mod/lines.md](../../design/core/mod/lines.md#session-signal): when `AGENT_SESSION` prints for an agent beside you.
