# Agent turns in a computer slot

Let an agent play a computer slot's turn before the turn ends. Part of [phase 4](README.md).

When the agent can act, and how the turn waits, comes from [computer-slot-turns.md](computer-slot-turns.md).

## Tasks

1. **Turn line.** Print `AGENT_TURN` for an agent player in a computer slot when its turn can be played, and in `SentientSystems_Resync()`. Commit: `feat(core): signal agent turns in computer slots`.
2. **Wait.** Hold the turn until the agent ends its turn, in the way the test found. Commit: `feat(core): hold the turn for a computer slot agent`.
3. **Two agents.** Check that the bridge plays two agents in one turn, one after the other, and logs each with its player. Commit: `test(core): play two agents in one turn`.

## Done when

In a game with you and two agents, each turn the agents play before the turn ends, and the run survives a reconnect during an agent's turn.

## Record

- [design/agents/turn-loop/turn-signal.md](../../design/agents/turn-loop/turn-signal.md): turns in a computer slot.
- [design/core/mod/lines.md](../../design/core/mod/lines.md#turn-events): when the line prints.
