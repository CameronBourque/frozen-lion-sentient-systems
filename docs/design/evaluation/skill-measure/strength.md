# Strength

How strong the agent's play is against the other players, from the [metrics line](../metrics-line.md), apart from the sweat level targets.

## Reference players

The agent is compared with every other living major player on the same turn. A player that is gone by a turn drops out of that turn's numbers.

The agent is left out of its own reference group. If the agent were in the group, its own number would move the median it is measured against, and a ratio to the leader would stop at 1 when the agent leads. Without the agent, a ratio above 1 shows how far ahead the agent is.

In phase 2 the other players are all native AI. In a game with several agents, the other agents are in each agent's reference group too.

The comparison only holds between runs on the same preset and seeds. The native AI's bonuses at higher difficulties skew every ratio, as [measures.md](../measures.md#relative-measures) says.

## Measures

The evaluator computes these measures for the agent at each snapshot turn:

- **Score rank.** The agent's place in score among all the living major players, with 1 the highest.
- **Score ratio.** The agent's score over the highest score among the reference players.
- **Science ratio.** The agent's science per turn over the reference players' median.
- **Culture ratio.** The agent's culture per turn over the reference players' median.
- **Production ratio.** The agent's production per turn, summed over its cities, over the reference players' median.
- **Cities.** The agent's number of cities, and that number over the reference players' median.
- **Population.** The agent's total population, and that number over the reference players' median.

The score is the one from the start of the turn, as the metrics line records it. The yields are the rounded numbers that the line holds.

Players with the same score share a place, so two players tied for the lead both rank 1. The median of an even number of players is the mean of the two middle numbers.

`measureGame` in `src/evaluation/measures.ts` computes the measures. Each ratio is a rule in its table, with the number it reads and whether it compares with the highest or the median.

Cities and population carry the raw count beside the ratio. The count is easy to read on its own, and the ratio still compares when the map size or the player count changes.

## Missing numbers

A measure is left out of a snapshot, and the report marks it missing, in these cases:

- The reference players' median or highest number is 0, such as culture in the first turns.
- The game has no metrics lines for that turn, because the bridge logged `metrics_failed`.
- No other major player is alive. The city and population counts still count, and the rank and the ratios are missing.
- The agent has no metrics line for that turn.
- The game has no metrics file.

The other measures of that snapshot still count, so one missing number doesn't drop the whole turn.

## Open questions

- Could a native AI play the agent's own slot on the same preset and seeds, as a reference run? Its skill measure would show what a native AI gets from the same start. The AI's choices may change the game's random rolls, so the two games may part ways early.

## Decisions

| Decision | Reason |
| --- | --- |
| The agent is compared with every other living major player, without itself | The agent's own number would move the median, and a ratio above 1 shows how far the agent leads |
| The measures take no account of the sweat level | The skill measure judges strength, and the targets judge the distance from a band |
| Cities and population carry both the count and the ratio | The count reads on its own, and the ratio compares across map sizes |
| A ratio with a median or highest number of 0 is left out and marked missing | Dividing by 0 gives no number, and the rest of the snapshot still counts |
| Players with the same score share a place in score | A tie for the lead is still the lead, so the rank doesn't depend on the order of the lines |
