# Agents' turn ends

End the agents' turns after yours, and give your seat back. Part of [phase 4](README.md).

The switch and the chain of switches are in [human-seats.md](../../findings/tuner/human-seats.md#method).

## Tasks

1. **Switch.** Add a gameplay script to the agent players mod that moves the local seat, and sets every other human seat back in the same call. A script of a mod's own [can switch the seat](../../findings/agent-runs/beside-you.md#what-we-know-now). Commit: `feat(agents): switch the local seat`.
2. **Chain.** Begin once the only active human turns are those of agents with a held end turn. Switch to each agent, send its held requests, and switch back to you. One rule then covers every [turn style](../../design/agents/slot-type/game-modes.md#turn-styles). Commit: `feat(agents): end the agents' turns after yours`.
3. **Recovery.** Cover the ways that a round can stop, with a Lua test for each:

   - An agent's turn begins again, during its switch or after it. End it again.
   - An agent is [defeated during its switch](../../findings/tuner/human-seats.md#what-we-know-now). Go on to the next agent.
   - Your turn begins again [during a switch](../../findings/agent-runs/beside-you.md#what-we-know-now). End it again after the switch back.

   Commit: `fix(agents): go on when a turn begins again or an agent is defeated`.

## Done when

Ten rounds of a hosted game with two agents end in each turn style, with every seat human at each turn start. A round in which an agent is defeated ends in your seat.

## Record

- [design/agents/turn-loop/turn-signal.md](../../design/agents/turn-loop/turn-signal.md): how an agent's turn ends beside you.
- [findings/tuner/late-turn-ends.md](../../findings/tuner/late-turn-ends.md#questions): whether the recovery frees a round.
