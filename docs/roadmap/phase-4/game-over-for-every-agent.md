# Game over for every agent

End the run as game over only once every agent player in the game is defeated, not every agent the run has played. Part of [phase 4](README.md).

The debt and its proposal are in [defeated-agents-check.md](../../tech-debt/defeated-agents-check.md).

The tasks put the rule in the core mod, which knows the agent players from their mark. If [choose-game-mode.md](choose-game-mode.md) gives the bridge the list of agent players, as when the bridge hosts the game, put the rule in the bridge instead, and drop the core mod line.

## Tasks

1. **Core mod line.** When an agent player is defeated and no agent player is left alive, print a game over line of its own after `AGENT_DEFEATED`. Commit: `feat(core): print a line when every agent player is defeated`.
2. **Bridge.** Stop the run as game over on that line, not on the agents that `turnSignal` has built. Test a defeat before the second agent's first turn in the run. Commit: `fix(core): end the run only when every agent player is defeated`.
3. **Debt.** Delete the debt file and its index row. Commit: `docs: remove the defeated agents debt`.

## Done when

A run in a game with two agent players stops as game over only when both are defeated, whatever turns the run has played.

## Record

- [design/core/mod/lines.md](../../design/core/mod/lines.md#game-over-lines): the new line.
- [design/agents/turn-loop/stopping.md](../../design/agents/turn-loop/stopping.md): the game over rule.
