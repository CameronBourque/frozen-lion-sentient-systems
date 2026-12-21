# Leader screens in a computer slot

Tell agents and you apart from the AIs by the **Agent** mark in diplomacy, and check that an agent in a computer slot answers its leader screens through the MCP tools. Part of [phase 4](README.md).

An AI asks an agent in a computer slot the same way it asks a human player. An AI that plays after the agent opens a leader screen at once, and one that plays before it opens a session that waits for the agent's turn. See [computer-slot-requests.md](../../findings/actions/diplomacy/computer-slot-requests.md).

Two AIs open no sessions with each other. See [between-ais.md](../../findings/actions/diplomacy/between-ais.md).

The core mod tells an AI from a human with `IsHuman()`, which changes each turn for a held-back player, and is false for you during an agent's turn. See [requests.md](../../findings/lua/computer-slots/requests.md#what-assumes-the-local-player).

## Tasks

1. **Players by mark.** Replace the `IsHuman()` checks in `SentientSystemsCore_Sessions.lua`, `SentientSystemsCore_StateDiplomacy.lua`, and `SentientSystemsCore_StateSessions.lua` with one that counts a player as an AI only when it is neither an agent player nor you.

   It can't read the slot status, which the hold-back handler changes each turn. See [hold-back.md](../../findings/lua/computer-slots/hold-back.md#what-we-know-now).

   Add Lua tests for a held-back agent, you during an agent's turn, and an AI. Commit: `fix(core): tell agents and AIs apart by the mark in diplomacy`.
2. **Leader screens through the MCP tools.** Hold back an agent player behind lower-ID AIs, and put its troops next to the borders of an AI on each side, as [computer-slot-requests.md](../../findings/actions/diplomacy/computer-slot-requests.md#method) does.

   Check that the agent gets the warning from the later AI with `AGENT_SESSION`, outside its turn, and the warning from the earlier AI at its turn start. Check that it answers each with the session response. Commit: `docs: check leader screens for an agent in a computer slot`.

## Done when

An agent in a computer slot answers a leader screen outside its turn and one at its turn start, through the MCP tools. Its diplomacy state reads you and each other agent the same way on every turn.

## Record

- [design/core/mod/state.md](../../design/core/mod/state.md): the diplomacy and sessions sections tell AIs apart by the mark.
- [design/core/mod/lines.md](../../design/core/mod/lines.md#session-signal): `AGENT_SESSION` prints for an agent in a computer slot only while it is the local player.
- [findings/actions/diplomacy/computer-slot-requests.md](../../findings/actions/diplomacy/computer-slot-requests.md): the check through the MCP tools.
