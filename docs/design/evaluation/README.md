# Evaluation

How we measure an agent's game: the numbers the bridge records, the relative measures that account for the stage of the game, and the targets for each sweat level. The [game review](../decision-support/game-review.md) and the [scenario tests](../testing.md#scenario-tests) use these numbers.

| File | Covers |
| --- | --- |
| [metrics-line.md](metrics-line.md) | The numbers the bridge records for every player at the start of each agent turn, and the calls that give them |
| [replay-data.md](replay-data.md) | The numbers the game records each turn for its end screen's graphs, which the bridge writes when it stops |
| [measures.md](measures.md) | The relative measures, and the target band for each sweat level |
| [skill-measure.md](skill-measure.md) | How strong and how reliable the agent's play is, apart from the sweat level targets, and the report that holds both |
| [reliability.md](reliability.md) | How the reliability numbers come from the log: failed actions, forced and stopped turns, and tokens and cost by model |
| [state-size.md](state-size.md) | The state's size at each snapshot, in bytes and in tokens, from each model's tokens per byte |

## Record now, judge later

The bridge records raw numbers during a game and judges nothing. The game review judges them after the game ends. A new target or measure then applies to old games without playing them again, so the MVP gate game stays a baseline for later phases.

## Agent numbers

The bridge's log already holds the numbers about the agent itself, so the metrics line doesn't repeat them. The review reads these from the log for each agent turn:

- the cost and the tokens of the model calls,
- the number of actions and of failed actions,
- whether the turn hit a limit or a [spending limit](../agents/turn-loop/stopping.md), and whether it ended with `force`,
- the waste that the [end-turn check](../decision-support/end-turn-check.md) found, such as idle units or unspent gold.

These numbers show whether a change made the agent cheaper or more reliable. The metrics line shows whether it played better.

## Decisions

| Decision | Reason |
| --- | --- |
| The bridge records raw numbers and the review judges them after the game | A new target or measure applies to old games without playing them again |
| The agent numbers come from the log, not the metrics line | The log already holds them for each turn |
