# A report for each agent

Measure every agent of a game in its evaluation report, not only the first one that ended a turn. Part of [phase 4](README.md).

The [metrics file](../../design/evaluation/metrics-line.md) already has a line for each player, and stays one file for the game. Each agent is compared with the other players on the same turn, so its numbers need theirs.

## Tasks

1. **Numbers.** In `src/evaluation/`, measure each player with a `turn_ended` record. The JSON report holds a list of agents, each with its player, models, snapshots, reliability, and state size.

   In the Markdown, give each agent a section with its own tables. A game with one agent keeps today's layout.

   Remove the warning that only the first player is measured. Commit: `feat(core): measure every agent in a game`.
2. **Summary.** Start the Markdown of a game with several agents with a table that has a row for each agent: its last score rank, failed action rate, forced turns, and tokens and cost per turn. Commit: `feat(core): compare the agents at the top of the report`.

## Done when

The report on the 10 turns of [two agents in one game](../../findings/agent-runs/beside-you.md#a-game-from-the-lobby) has a section for each agent. The two agents' model calls add up to the log's `model_call` records on turns that ended. A log with one agent gives the same numbers as before.

## Record

- [design/evaluation/skill-measure/report.md](../../design/evaluation/skill-measure/report.md): the report's fields and sections, and which players it measures.
- [design/evaluation/skill-measure/reliability.md](../../design/evaluation/skill-measure/reliability.md#records-and-turns): how records are split between agents.
