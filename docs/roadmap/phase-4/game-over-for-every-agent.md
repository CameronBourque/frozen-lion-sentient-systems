# Game over for every agent

End the run only once every agent player in the game is defeated, and end one agent's part in it at its own defeat. Part of [phase 4](README.md).

The debt and its proposal are in [defeated-agents-check.md](../../tech-debt/defeated-agents-check.md).

The rule goes in the core mod, which reads the agent players from the [player list](../../design/architecture/agent-players.md#player-list) and asks the game who is alive. The bridge keeps no list of defeated agents.

One run plays every agent, with one start and one stop. A defeated agent stops playing inside the run, and the run goes on for the others.

## Tasks

1. **Core mod line.** Print `NO_AGENTS_LEFT <turn>` after `AGENT_DEFEATED` when no agent player is left alive, and on a resync, for a run that starts after the last defeat. Read and log the line in the bridge. Commit: `feat(core): print a line when no agent player is left`.
2. **End of the run.** Stop the run as game over on that line, not on the agents that `turnSignal` has built. Test a defeat before the second agent's first turn in the run. Commit: `fix(core): end the run only when every agent player is defeated`.
3. **End of one agent.** On `AGENT_DEFEATED`, cancel that agent's turn and its model call, and drop its waiting signals and leader screens. Send nothing to its model after that.

   The run stays started, and the other agents play on. A turn that fails because its agent was defeated doesn't stop the run, as [a stopped turn](../../design/agents/turn-loop/stopping.md) does otherwise. Test both. Commit: `fix(core): end a defeated agent's turn`.
4. **Live check.** In a hosted game with two agents, defeat one while its model plays, then the other. Then start a run again in the same game. Check that:

   - The first defeat ends that agent's turn, with no model call after it, and the run and the round go on.
   - The other agent plays its next turn.
   - The second defeat stops the run, and so does the new start.

   Commit: `docs: check the defeat of one agent and of every agent`.
5. **Debt.** Delete the debt file and its index row. Commit: `docs: remove the defeated agents debt`.

## Done when

A run in a game with two agent players goes on after the first defeat, with no model call for the defeated agent, and stops as game over when both are defeated, whatever turns the run has played.

## Record

- [design/core/mod/lines/load-and-end.md](../../design/core/mod/lines/load-and-end.md#game-over-lines): the new line.
- [design/agents/turn-loop/stopping.md](../../design/agents/turn-loop/stopping.md): the game over rule.
- [design/agents/turn-loop/turn-signal.md](../../design/agents/turn-loop/turn-signal.md): what a defeat does to an agent's turn and signals.
- [findings/state/victories/game-end.md](../../findings/state/victories/game-end.md): the live check.
