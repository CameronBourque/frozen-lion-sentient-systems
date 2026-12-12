# Phase 2: metrics steps

The finished steps of [phase 2](../README.md) that record each player's numbers for the game review. The step table's `#` column sets their order.

## Metrics line

Pull request: feat(core): add the metrics line.

`SentientSystems_GetMetrics()` in the core mod lists every living major player, met or not, with the score and its categories.

After each agent turn ends, the bridge appends one line for each player to a `.metrics.jsonl` file named after the game's log file. A line it can't read or write is a warning, and the turns go on.

On 2026-11-28, 3 agent turns on a save at turn 391, with 18 living major players and score victory off, wrote 3 lines for each player. The game cancelled one end turn and started that turn again, so the lines cover turn 391 twice and turn 392 once.

Score victory hid the Score tab, so the categories were checked against the raw counts of techs, civics, wonders, great people, and era score. They matched for the agent and two players it hadn't met.

- The call, the file, and the rule for a repeated turn are in [design/evaluation/metrics-line.md](../../../design/evaluation/metrics-line.md), and the file's name in [design/core/bridge/logs.md](../../../design/core/bridge/logs.md).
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

## Era and victory metrics

Pull request: feat(core): add the era and victory progress to the metrics.

Each player's metrics line holds `era` and `victories`. The era is the era type, the era score, the age, and the era scores that the next normal and golden ages need, left out without Rise and Fall.

The victories are the game's progress toward each victory that is on, with each count beside the number it needs: the science stages and light years, the visiting tourists, the capitals captured, the civs converted, and the diplomatic points.

The state's victories section and the metrics share their rules through `Scripts/SentientSystemsCore_Victories.lua`.

On 2026-11-28, `--end-turn-only --turns 1` on a save at turn 114, with 12 living major players and Gathering Storm, wrote one line for each player with both fields. On turn 115 the agent's era and victories matched its state, and each player's era score matched the Era Score category.

The game's progress follows the counts for diplomatic, domination, and religion, but not for culture, and science read 0 until the game processed the turn.

- The calls, the counts, and what is left out are in [design/evaluation/metrics-line.md](../../../design/evaluation/metrics-line.md#era), with the victories in its [victories](../../../design/evaluation/metrics-line.md#victories) section.
- The progress of each victory, the domination rule, and the open culture and science questions are in [findings/state/victories/](../../../findings/state/victories/README.md), one file for each victory.
