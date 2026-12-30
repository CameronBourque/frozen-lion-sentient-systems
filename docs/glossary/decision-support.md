# Decision support and evaluation terms

The names for the bridge code that helps the agents decide, and for how their play is measured. Part of the [glossary](README.md).

| Term | Meaning | Details |
| --- | --- | --- |
| Decision helper | Bridge code that reads the state and returns a ranked list of options for one kind of decision. It never acts | [helpers.md](../design/decision-support/helpers.md) |
| End-turn check | The bridge's check for blockers and unused resources when the agent calls `end_turn`. Unused resources stop only the first call of a turn | [end-turn-check.md](../design/decision-support/end-turn-check.md) |
| Game review | The review after a game ends that finds turning points and blunders from the metrics lines and decision records, and writes lessons for you to review | [game-review.md](../design/decision-support/game-review.md) |
| Map quiz | An automatic test that asks each model tier questions about saved maps, with answers that code computed, to pick the map format | [map-format.md](../design/decision-support/map-format.md#map-quiz) |
| Metrics line | One line of numbers, such as score, yields, and victory progress, that the bridge writes for each player at the start of each game turn | [metrics-line.md](../design/evaluation/metrics-line.md) |
| Model tier | A level of model, light, standard, or strong, that model routing picks for a model turn. Each tier is a model the user picks | [model-routing.md](../design/decision-support/model-routing.md#tiers) |
| Region summary | One line of counts for a part of the map, such as the land around a city. A candidate map format | [map-format.md](../design/decision-support/map-format.md#candidate-formats) |
| Relative measure | One of the agent's numbers compared with the other players' numbers on the same turn, such as its rank or its ratio to the leader | [measures.md](../design/evaluation/measures.md#relative-measures) |
| Scenario test | A test that loads a save at one hard moment, lets the agent play a few turns, and checks the outcome with code | [testing.md](../design/testing.md#scenario-tests) |
| Significance score | The bridge's score for how much a model turn matters, from its wake triggers, the decisions waiting, and the scoreboard. It sets the model tier | [model-routing.md](../design/decision-support/model-routing.md#significance-score) |
| Skill measure | The measures of how strong the agent's play is against the other living major players, apart from the sweat level targets | [skill-measure/](../design/evaluation/skill-measure/README.md) |
| Standing order | A multi-turn plan, such as a build list or a unit goal, that plain code in the bridge carries out each turn until it finishes or the agent cancels it | [standing-orders.md](../design/decision-support/standing-orders.md#orders) |
| State diff | The changes since the agent's last model turn, which the bridge sends in place of the full state | [standing-orders.md](../design/decision-support/standing-orders.md#state-diff) |
| Target band | The range of relative measures that counts as on target for one sweat level | [measures.md](../design/evaluation/measures.md#targets) |
| Turning point | A window of turns where the agent fell behind the other players, found by the game review | [game-review.md](../design/decision-support/game-review.md#steps) |
| Wake trigger | An event that makes the bridge run the model on an agent turn, such as a war declaration or a failed order step. With no wake trigger, standing orders play the turn | [standing-orders.md](../design/decision-support/standing-orders.md#wake-triggers) |
