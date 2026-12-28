# Measures and targets

How the game review turns the [metrics line](metrics-line.md) into measures that account for the stage of the game, and the target band for each sweat level.

## Relative measures

Every player in a game is in the same stage on a given turn. A number compared with the other players' numbers on the same turn accounts for the stage, and a fixed target for each turn breaks when the map size, speed, or player count changes. The review turns each number into these measures:

- **Rank.** The agent's place among the living major players.
- **Ratio to the median.** The agent's number over the median player's number.
- **Ratio to the leader.** The agent's number over the highest number. It is 1 when the agent leads.
- **Lead.** When the agent leads, its number over the second player's number.
- **Share.** The agent's part of the total over all players, such as its share of all science.

The review sums the measures up for each era: the median rank over the era's turns, and each ratio on the era's last turn. Eras mark the stages of a game on any game speed.

The native AI's bonuses at higher difficulties skew every relative measure. The MVP gate preset uses Prince, which [gives the AI a small bonus](../../findings/lua/front-end/player-difficulty.md#what-we-know-now). The targets below assume a difficulty that gives the native AI no bonus.

## Targets

Each sweat level has its own target band over the same measures. A sweat level is judged by its distance from its band, not by how high its numbers are. A balanced agent far ahead of every rival misses its target.

These targets are a starting point. When testing finds better markers or better bands, replace them here.

| Sweat level | On target | Off target |
| --- | --- | --- |
| No sweat | Progress toward at least two victories is above the median player's. The agent stays out of last place in score for all but one era and loses no city it founded | Progress in one victory far above the rest, or play that matches a super sweat agent's numbers |
| Balanced | Score rank in the top half, and a score ratio to the leader of at least 0.85 at the end of each era from the Classical era on | A ratio to the leader below 0.85, or a lead over the second player above 1.25 |
| Super sweat | Score rank 1 by the end of the Industrial era, and rank 1 in its chosen victory's progress from then on | Rank 2 or lower after the Industrial era, or progress spread over several victories |

A super sweat agent's chosen victory is the one its plan names. If its plan names none, it is the victory with the agent's highest progress.

The no sweat targets measure spread, not strength, because a no sweat agent plays on whims. The floor in its row only checks that it still plays a real game.

## Open questions

- How do the targets change at difficulties where the native AI has bonuses? The agent's own earlier games on the same preset may be a better comparison there.

## Decisions

| Decision | Reason |
| --- | --- |
| Measures compare the agent with the other players on the same turn | Every player on one turn is in the same stage, and fixed targets break when the settings change |
| Each sweat level has its own target band | A balanced agent that races ahead misses its sweat level as much as one that falls behind |
| The targets are a starting point that testing replaces | They come from reasoning, not from games |
