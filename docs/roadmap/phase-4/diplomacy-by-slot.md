# Diplomacy by slot

Give an agent only what a native AI gets from another AI, in a computer slot and a human slot alike. Part of [phase 4](README.md).

No leader screen opens between two AIs or two humans. What an AI gets is in [between-ais.md](../../findings/actions/diplomacy/between-ais.md), and what an agent in a computer slot gets is in [computer-slot-requests.md](../../findings/actions/diplomacy/computer-slot-requests.md). The session handling is in [turn-actions.md](../phase-1/done/turn-actions.md#diplomacy-sessions).

The core mod tells an AI from a human with `IsHuman()`, which changes each turn for a held-back player. See [requests.md](../../findings/lua/computer-slots/requests.md#what-assumes-the-local-player).

## Tasks

1. **Computer slot.** For an agent in a computer slot, remove the diplomacy session state, the closing of goodbye sessions, and their messages. Commit: `feat(core): skip leader screens for computer slot agents`.
2. **AI requests.** Give a computer slot agent the requests that a native AI gets, and let it answer them. Commit: `feat(core): answer AI requests in a computer slot`.
3. **Human slot.** Match the messages an agent in a human slot gets to what a computer slot agent gets. Commit: `feat(core): give agents in human slots the same diplomacy`.

## Done when

An agent in a computer slot and one in a human slot get the same diplomacy state for the same request, and no session waits on a computer slot agent.

## Record

- [design/core/mod/state.md](../../design/core/mod/state.md): the diplomacy section by slot, and its decision.
- [design/core/mod/lines.md](../../design/core/mod/lines.md#session-signal): whether `AGENT_SESSION` still prints for a computer slot.
