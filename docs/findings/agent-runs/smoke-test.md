# Smoke test run

Status: confirmed. One run of the phase 2 smoke test, which the agent played from turn 1 to a culture victory on turn 91, in a running game on Windows.

How the agent loop plays a whole game with no manual help: what stopped the run and what was fixed before each restart, the actions, time, and tokens per turn, and the first skill measure baseline.

## Questions

None open.

## What we know now

### Setup

The game was the smoke test preset in [design/testing.md](../../design/testing.md#presets), started with `npm run preset -- smoke`. The model was `gpt-6.2-sol` on a ChatGPT Plus plan, in the subscription token mode, with low effort.

The bridge ran with `logLevel: decisions` and the default turn limits: 3 retries per action, 250 actions per turn, and 15 minutes per turn. The run limit `tokensPerRun` started at 1,000,000, then went to 5,000,000 and to 30,000,000 as the run's turns cost more.

The core mod went from 0.50.8 to 0.50.12 over the run, as the fixes below merged.

### Ending

On turn 91 the agent won a culture victory. The bridge kept waiting for a turn that never came, and was stopped by hand. The [game over](../state/victories/game-end.md) lines and the [replay data](../state/replay-data.md) came after the run.

The turn 91 autosave was then loaded and the agent's turn 91 actions played again by hand, so the replay data covers the game as the agent played it.

The replay data gave the agent 8 cities, 23 great people, 4 wonders, 16 districts, and 41 buildings by turn 91.

### Pauses

Each pause stopped the bridge, and each restart loaded the game where the turn stopped, except where a load is named. No pause needed a click in the game.

| Turn | What stopped it | Fix before the restart |
| --- | --- | --- |
| 11 | The run limit of 1,000,000 tokens | None. The limit went up |
| 28 | Stopped by hand, and the turn 27 autosave was loaded | `fix(core): have the agent answer AI leader screens, during and between turns` (#215) |
| 30 | The plan's usage limit | `fix(core): log a plan's usage limit once, with one period` (#217) |
| 36 | The provider was overloaded, and the bridge sat idle | `fix(core): stop the run on a stopped turn, and retry model outages` (#220) |
| 44 | The plan's usage limit | None |
| 48 | Stopped by hand | `fix(core): make model calls hit the prompt cache` (#222) and `fix(core): send the ChatGPT plan's cache key as a session-id header` (#224) |
| 54 | A World Congress turn signal came while the last turn ended, and the turn 53 autosave was loaded | `fix(core): play a turn whose signal comes while the last one ends` (#226) |
| 62 | The run limit of 5,000,000 tokens | None. The limit went to 30,000,000 |
| 73 | The plan's 5-hour usage limit | None |
| 91 | Stopped by hand after the victory | None |

### Forced turn

Turn 74 was the only turn that hit a turn limit. Its end was forced at the retries per action limit, after 4 failures in a row.

A crossbowman and a heavy chariot shared a tile, and the game lets neither take orders until one of them moves. The reasons the model got didn't say so, so it tried other orders on the same units.

`fix(core): say when a unit can't take orders because it shares its tile` (#233) came after the run, and [stacked-units.md](../actions/stacked-units.md) has the check. The turn wasn't played again.

### Play

The numbers below count the turns of the game as it finished. The turns played again after the loads of turns 27 and 53 are left out.

| Turns | Actions per turn | Agent time per turn | Tokens per turn | Read from the cache |
| --- | --- | --- | --- | --- |
| 1 to 47 | 5.7 | 23 s | 202,000 | 18% |
| 48 to 91 | 8.6 | 30 s | 544,000 | 88% |
| 1 to 91 | 7.1 | 27 s | 367,000 | 68% |

The agent took 644 actions, and 34 failed. It made 812 model calls. The longest agent turn took 59 s, and the costliest spent about 1,275,000 tokens. With the native AI's turns, each game turn took about a minute.

The run spent 35,949,700 tokens across its 10 starts of the bridge. The plan has no price per token, so the run has no cost in dollars.

The cache share rose after the restart on turn 48, when the cache fixes merged. Before them, most calls of a turn read nothing from the cache. The plan used only the cache key in a `session-id` header, as [run-modes/subscription-token.md](../../design/core/run-modes/subscription-token.md) says.

### Baseline

`npm run evaluate` on the run's 10 log files gave the first baseline. It reads every line in the logs, the turns played again included, so its reliability counts are a little higher than the ones above.

| Turn | Score rank | Score ratio | Science ratio | Culture ratio | Production ratio | Cities | Population |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 50 | 1 | 1.98 | 5.33 | 4.44 | 2.82 | 6 | 23 |
| 91 | 1 | 2.25 | 2.03 | 4.80 | 5.54 | 8 | 67 |

| Number | Whole game |
| --- | --- |
| Turns ended | 91 |
| Actions | 692 |
| Failed actions | 37, 5.3% |
| Forced turns | 1, at the retries per action limit |
| Stopped turns | 6 |
| Input tokens per turn | 394,569 |
| Output tokens per turn | 482 |
| Model calls | 881 |
| Cost per turn | Missing, since the plan has no price |

## Method

1. Set `tokensPerSession`, start the preset with `npm run preset -- smoke`, and start a run with a model, as [design/testing.md](../../design/testing.md#bridge-runs) says.
2. Let the agent play. At each pause, fix the cause if it is a bug, then start a run again on the loaded game, or load the autosave of the turn before the bug.
3. Copy the log and metrics files of each start of the bridge into one folder, and run `npm run evaluate -- <folder>`.
4. Count the actions, failures, time, and tokens of each turn from the `action`, `model_call`, `turn`, and `turn_ended` records. For a turn played again after a load, keep only the last play.

## Results

- **Run.** Turns 1 to 91 with no manual help in the game, ended by a culture victory, over 10 starts of the bridge. No `ERROR` lines, and 1 forced turn, on turn 74. Run on Windows from 2026-12-03 to 2026-12-04.
- **Cost.** 367,000 tokens per turn, 68% of them read from the cache, and 35,949,700 tokens in all, on a ChatGPT Plus plan.
- **Baseline.** Score rank 1 on turns 50 and 91, with score ratios of 1.98 and 2.25, and a failed action rate of 5.3%.

Date checked: running game on Windows on 2026-12-04.
