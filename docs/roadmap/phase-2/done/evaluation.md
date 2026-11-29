# Phase 2: evaluation steps

The finished steps of [phase 2](../README.md) that judge an agent's game from its metrics lines and log. The step table's `#` column sets their order.

## Skill measure

Pull request: docs: add the skill measure.

The skill measure compares the agent with every other living major player every 10 turns and at the last turn, apart from the sweat level targets. It has score rank, the score ratio to the best other player, and ratios to the median for science, culture, production, cities, and population.

The reliability numbers come from the log at the default level: the failed action rate, the forced and stopped turns, and the cost and tokens per turn. The report design names what `npm run evaluate` reads, and the fields of its JSON and Markdown files.

- The measures, the reliability numbers, the report, and their decisions are in [design/evaluation/skill-measure.md](../../../design/evaluation/skill-measure.md).
- The open questions on `model_call` with several agents and on a native AI reference run are in its [open questions](../../../design/evaluation/skill-measure.md#open-questions).
