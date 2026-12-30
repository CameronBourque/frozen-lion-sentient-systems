# Phase 2: evaluation steps

The finished steps of [phase 2](../README.md) that judge an agent's game from its metrics lines and log. The step table's `#` column sets their order.

## Skill measure

Pull request: docs: add the skill measure.

The skill measure compares the agent with every other living major player every 10 turns and at the last turn, apart from the sweat level targets. It has score rank, the score ratio to the best other player, and ratios to the median for science, culture, production, cities, and population.

The reliability numbers come from the log at the default level: the failed action rate, the forced and stopped turns, and the cost and tokens per turn. The report design names what `npm run evaluate` reads, and the fields of its JSON and Markdown files.

- The measures, the reliability numbers, the report, and their decisions are in [design/evaluation/skill-measure/](../../../design/evaluation/skill-measure/README.md).
- The reliability numbers moved to [design/evaluation/skill-measure/reliability.md](../../../design/evaluation/skill-measure/reliability.md) in the evaluator step, with the open question on `model_call` with several agents.
- The open question on a native AI reference run is in the skill measure's [open questions](../../../design/evaluation/skill-measure/strength.md#open-questions).

## Evaluator

Pull request: feat(core): add the evaluator.

`npm run evaluate -- <log file>` reads a game's log and metrics file and writes the skill measure report next to the log, as JSON and as Markdown. The bridge now writes the metrics lines at the start of each agent turn and once more when it stops.

The evaluator keeps the latest write of each turn and point, and reads the last snapshot from the `final` lines. The reliability numbers cover the whole game and each snapshot's window, with the tokens and cost of each model.

On 2026-11-29, `--end-turn-only --turns 10` on a save at turn 85, with 12 living major players, played 10 agent turns. The game cancelled the end of turns 85 and 86, so they covered turns 85 to 92, and each turn kept one set of `start` lines.

`npm run evaluate` wrote both files. They gave the agent rank 1 on turn 92 with 1199 against 449, and 8 turns ended with no failed actions.

The **Score** tab, read once the game reached turn 93, showed the agent first with 1202 against 453, and the 12 players in the same order. Each score was a few points higher, because the game updates the score when it processes the turn.

- The command, the report's fields, and the snapshots are in [design/evaluation/skill-measure/report.md](../../../design/evaluation/skill-measure/report.md).
- The reliability numbers and how the log's records map to turns are in [design/evaluation/skill-measure/reliability.md](../../../design/evaluation/skill-measure/reliability.md).
- The `start` and `final` writes, and which write the review keeps, are in [design/evaluation/metrics-line.md](../../../design/evaluation/metrics-line.md#turns-and-failures).
