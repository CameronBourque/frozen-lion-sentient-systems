# Phase 2: metrics steps

The finished steps of [phase 2](../README.md) that record each player's numbers for the game review. The step table's `#` column sets their order.

## Metrics line

Pull request: feat(core): add the metrics line.

`SentientSystems_GetMetrics()` in the core mod lists every living major player, met or not, with the score and its categories.

After each agent turn ends, the bridge appends one line for each player to a `.metrics.jsonl` file named after the game's log file. A line it can't read or write is a warning, and the turns go on.

On 2026-11-28, 3 agent turns on a save at turn 391, with 18 living major players and score victory off, wrote 3 lines for each player. The game cancelled one end turn and started that turn again, so the lines cover turn 391 twice and turn 392 once.

Score victory hid the Score tab, so the categories were checked against the raw counts of techs, civics, wonders, great people, and era score. They matched for the agent and two players it hadn't met.

- The call, the file, and the rule for a repeated turn are in [design/evaluation/metrics-line.md](../../../design/evaluation/metrics-line.md), and the file's name in [design/core/logs.md](../../../design/core/logs.md).
- The points per item, the score that lags its categories during a turn, and the check's results are in [findings/state/scoreboard.md](../../../findings/state/scoreboard.md#results).

## Yield and empire metrics

Pull request: feat(core): add yields and empire counts to the metrics.

Each player's metrics line holds `yields` and `empire`. The yields are science, culture, and faith per turn, the gold balance, gold per turn before and after upkeep, production and food summed over the cities, and favor with Gathering Storm.

The empire counts are military strength, cities, population, and the techs and civics researched.

The game shows yields rounded down to a tenth, not to the nearest tenth. The metrics and the agent's state now round them down too, through `SentientSystems_RoundDown`. Before the fix, the state's culture, faith, and gold per turn read one tenth over the top bar.

`--end-turn-only` plays each agent turn with a runner that ends it with force and calls no model, so a live check of the metrics spends no tokens.

On 2026-11-28, `--end-turn-only --turns 1` on a save at turn 30, with 6 living major players, wrote one line for each player with every field. The agent's line matched the top bar, the **Reports** screen, the leader panel, and the tech and civic counts.

- The calls, the rounding, and the two gold incomes are in [design/evaluation/metrics-line.md](../../../design/evaluation/metrics-line.md), and the runner in [design/agents/turn-loop/](../../../design/agents/turn-loop/README.md#runners).
- The top bar's rounding, with the raw values, is in [findings/state/player.md](../../../findings/state/player.md#results).
