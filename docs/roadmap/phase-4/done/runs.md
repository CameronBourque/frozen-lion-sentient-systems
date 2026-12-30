# Phase 4: one run for several agents

The done steps of [phase 4](../README.md) about how one run plays several agents. Part of the [done steps](README.md).

## Game over for every agent

Pull request: fix(core): end the run only when every agent player is defeated.

A run ends as game over once every agent player in the game is defeated, whatever turns it has played. One agent's defeat cancels only that agent's turn, and nothing goes to its model after that. The run stays started for the others, with one start and one stop for all of them.

The check ran on Windows on 2026-12-30 in a hosted game with one person, two agents, and one native AI, with only our mods and a mod menu helper on. GPT-6.2 Sol played both agents on low effort, and a script defeated each one during its turn.

- **The first defeat.** The agent's turn was cancelled, and the log shows no model call for it after that. The other agent finished its turn and played the next one.
- **The second defeat.** The run stopped as game over, and the rounds went on without it.
- **A new start.** It stopped at once, and spent no tokens.
- **Not tested.** A leader screen that is open when its agent is defeated, and a load of a save from before a defeat. Only the automated tests cover them.

Where the results live:

- The line that says no agent is left is in [load-and-end.md](../../../design/core/mod/lines/load-and-end.md#game-over-lines).
- The game over rule is in [stopping.md](../../../design/agents/turn-loop/stopping.md), and what a defeat does to an agent's turn is in [turn-signal.md](../../../design/agents/turn-loop/turn-signal.md#a-defeated-agent).
- What the game does, and the live check, are in [game-end.md](../../../findings/state/victories/game-end.md#results).
