# Agents' turn ends

End the agents' turns after yours, and give your seat back. Part of [phase 4](README.md).

The one-call switch is in [human-seats.md](../../findings/tuner/human-seats.md#method). The mod doesn't use the chain there, which makes its list of agents once. In the dynamic and one at a time [turn styles](../../design/agents/slot-type/game-modes.md#turn-styles), an agent's turn can begin after another agent's ends.

Instead, the mod works out the next switch from the game's state each time. An agent is done with a game turn when it has a held end turn for it, or when the mod has already sent its end turn.

## Tasks

1. **Switch.** Add a gameplay script to the agent players mod that moves the local seat, and set every other human seat back in the same call. A script of a mod's own [can switch the seat](../../findings/agent-runs/beside-you.md#what-we-know-now).

   Core makes `ExposedMembers.SentientSystems` again on each load, so give the script a table of its own. Commit: `feat(agents): switch the local seat`.
2. **Turn signal.** Have core ask the agent players mod whether an agent is done, with `isTurnDone(playerID)` in the [shared table](../../design/architecture.md#player-list). For an agent that is done, print no `AGENT_TURN`, from the turn event or from the resync, and keep its end turn request.

   Otherwise the bridge plays a turn that begins again, and the agent's late `end_turn` can end its next turn unplayed. With no such function, core prints every signal. Commit: `feat(core): skip the turn signal of an agent that is done`.
3. **Turn ends.** Share `isTurnDone`, and follow these rules:

   - Start when every active human turn is that of an agent that is done. Remember the local player as the seat to go back to.
   - Switch to an active agent that is done. After `Events.LocalPlayerChanged`, send its held requests, with the end turn last.
   - When its turn is over or it is defeated, work out the next switch. With no such agent left, switch back.

   A held end turn sends the game nothing, so an agent that ends after you may fire no event. First test whether `ContextPtr:SetUpdate` can check the state while an end turn is held. See question 2 in [contexts.md](../../findings/lua/contexts.md#questions).

   Add a Lua test for each turn style, for an agent that ends after you, and for a [defeat during the switch](../../findings/tuner/human-seats.md#what-we-know-now). Commit: `feat(agents): end the agents' turns after yours`.
4. **Turns that begin again.** The rules above cover an agent's turn that begins again after the switch away from it. For the other two cases, send a second end turn, with a Lua test for each:

   - An agent's turn begins again [during its switch](../../findings/agent-runs/beside-you.md#what-we-know-now). End it again at once.
   - Your turn begins again during a switch. End it again after the switch back.

   Send it only on `Events.PlayerTurnActivated`, not after a wait, because a second end turn [can skip a turn](../../findings/actions/end-turn.md#ending-the-turn). Commit: `fix(agents): end a turn that begins again`.
5. **Live check.** Play the rounds in "Done when". Include a World Congress, for question 3 in [late-turn-ends.md](../../findings/tuner/late-turn-ends.md#questions). If an agent has to act in a second round of the same game turn, it isn't done in that round. Commit: `docs: record the live check of the agents' turn ends`.

## Done when

Ten rounds of a hosted game with two agents end in each turn style, with every seat human at each turn start. They include rounds in which an agent ends after you.

A round in which an agent is defeated ends in your seat. No agent plays a game turn that it already ended.

## Record

- [design/agents/turn-loop/turn-signal.md](../../design/agents/turn-loop/turn-signal.md): how an agent's turn ends beside you, and when it gets no signal.
- [design/architecture.md](../../design/architecture.md#held-requests): `isTurnDone`, and what starts the switches.
- [findings/lua/contexts.md](../../findings/lua/contexts.md#questions): what a UI script can run on when no event fires.
- [findings/tuner/late-turn-ends.md](../../findings/tuner/late-turn-ends.md#questions): whether a turn that begins again still holds a round, and the second rounds.
