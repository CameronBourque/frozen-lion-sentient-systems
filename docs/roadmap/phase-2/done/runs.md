# Phase 2: run steps

The finished steps of [phase 2](../README.md) that play a whole game with the agent loop, to find the bugs that stop one and to measure it. The step table's `#` column sets their order.

## Smoke test

Pull request: docs: record the smoke test.

The agent played the smoke test preset from turn 1 to a culture victory on turn 91, with no manual help in the game and no `ERROR` lines. The step had asked for turn 100 or later, and a game end counts as passing, since the game can't go on.

The run paused 10 times, at the run's token limit, at the plan's usage limit, at a provider outage, and by hand. 6 bugs got their own `fix:` PR before the bridge started again, and 2 restarts loaded an earlier autosave.

Turn 74 was forced at the retries per action limit, by two units that shared a tile. Its fix, `fix(core): say when a unit can't take orders because it shares its tile`, merged after the run, and the turn wasn't played again.

The game over lines and the replay data were added after the victory, and the turn 91 autosave was played again by hand to write the replay data.

- The setup, the pauses, the numbers per turn, and the first baseline are in [findings/agent-runs/smoke-test.md](../../../findings/agent-runs/smoke-test.md).
- The ChatGPT plan's cache answer is in [findings/plan-access/openai.md](../../../findings/plan-access/openai.md), and the guide to the token limits is in [design/core/bridge/settings.md](../../../design/core/bridge/settings.md).
- The game end is in [findings/state/victories/game-end.md](../../../findings/state/victories/game-end.md), and the replay data in [design/evaluation/replay-data.md](../../../design/evaluation/replay-data.md).

## MVP gate

Pull request: docs: record the MVP gate results.

The agent played the MVP gate preset from turn 1 to a science victory on turn 200, with no manual help in the game and no `ERROR` lines, over 6 starts of the bridge. It spent 118,716,137 tokens, about 597,000 a turn.

Turn 143 was forced at the retries per action limit, by alert orders with no reason. Its fix, `fix(core): say why a unit can't go on alert or skip`, merged before the run went on.

The state was trimmed on turn 103 with `feat(core): trim the state`, and `feat(core): let an archaeologist excavate` added an order a culture victory needs.

- The setup, the pauses, the numbers per turn, the state size per era, and the evaluation report, the baseline for phase 7, are in [findings/agent-runs/mvp-gate/](../../../findings/agent-runs/mvp-gate/README.md).
- Where the play fell short is in [play.md](../../../findings/agent-runs/mvp-gate/play.md).
- The `state_size` record is in [design/core/bridge/logs.md](../../../design/core/bridge/logs.md), and its report in [design/evaluation/skill-measure/report.md](../../../design/evaluation/skill-measure/report.md).
- The state size of the game and the trim are in [design/testing.md](../../../design/testing.md#the-mvp-gate-game), and the cost per game in [findings/agent-runs/mvp-gate/](../../../findings/agent-runs/mvp-gate/README.md#the-game).
