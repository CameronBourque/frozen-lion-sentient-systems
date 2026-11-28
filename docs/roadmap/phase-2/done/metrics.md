# Phase 2: metrics steps

The finished steps of [phase 2](../README.md) that record each player's numbers for the game review. The step table's `#` column sets their order.

## Metrics line

Pull request: feat(core): add the metrics line.

`SentientSystems_GetMetrics()` in the core mod lists every living major player, met or not, with the score and its categories.

After each agent turn ends, the bridge appends one line for each player to a `.metrics.jsonl` file named after the game's log file. A line it can't read or write is a warning, and the turns go on.

On 2026-11-28, 3 agent turns on a save at turn 391, with 18 living major players and score victory off, wrote 3 lines for each player. The game cancelled one end turn and started that turn again, so the lines cover turn 391 twice and turn 392 once.

Score victory hid the Score tab, so the categories were checked against the raw counts of techs, civics, wonders, great people, and era score. They matched for the agent and two players it hadn't met.

- The call, the file, and the rule for a repeated turn are in [design/evaluation.md](../../../design/evaluation.md#metrics-line), and the file's name in [design/core/logs.md](../../../design/core/logs.md).
- The points per item, the score that lags its categories during a turn, and the check's results are in [findings/state/scoreboard.md](../../../findings/state/scoreboard.md#results).
