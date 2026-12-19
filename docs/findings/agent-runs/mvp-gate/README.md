# MVP gate run

Status: confirmed. The run of the phase 2 [MVP gate](../../../roadmap/phase-2/done/runs.md#mvp-gate) in a running game on Windows, won by science on turn 200. The agent played the Aztecs under Montezuma.

How the agent played a full game on the MVP gate preset: what stopped each start of the bridge, the numbers per turn, and the evaluation report.

## Questions

None open.

## What we know now

### Setup

The game is the MVP gate preset in [design/testing.md](../../../design/testing.md#presets), started with `npm run preset -- mvp-gate`. The model is `gpt-6.2-sol` on a ChatGPT Plus plan, in the subscription token mode, with low effort, as in the [smoke test](../smoke-test.md#setup).

The bridge runs with `logLevel: decisions`, `tokensPerRun` at 50,000,000, and `tokensPerTurn` at 4,000,000.

### Pauses

| Start | Turns | What stopped it |
| --- | --- | --- |
| 1 | 1 to 70 | The plan's usage limit, during turn 70 |
| 2 | 70 to 103 | The plan's usage limit, during turn 103 |
| 3 | 103 to 138 | The plan's weekly usage limit, during turn 138 |
| 4 | 138 to 159 | The plan's usage limit, during turn 159, on a fresh weekly usage |
| 5 | 159 to 180 | The plan's usage limit, during turn 180 |
| 6 | 180 to 200 | The science victory on turn 200, with 22% of the 5-hour usage left |

No start logged an `ERROR` line. Starts 1 and 2 each used up one fresh 5-hour usage window, and the first also used about 15% of the plan's weekly usage. Start 3 used up the last 14% of the weekly usage.

One turn was forced, turn 143 in start 4, at the limit of failed actions in a row. A peace offer failed, and then three `alert` orders, each with "The unit can't alert now" and no reason why.

The forced end skipped four units that needed orders. The agent tried `alert` 7 times in start 4 and it never worked.

Start 5 ran with the reasons for alert and skip, and no turn was forced. Alert failed once, naming the enemy in sight, and the agent fortified the unit instead.

| Start | Turns played | Time | Tokens | Tokens per turn | Read from the cache | State at the end |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | 70 | 27 min | 17,357,966 | 248,000 | 83% | 90,238 bytes on turn 70 |
| 2 | 33 | 23 min | 23,104,621 | 700,000 | 89% | 131,625 bytes on turn 103 |
| 3 | 35 | 21 min | 19,400,443 | 554,000 | 88% | 107,737 bytes on turn 138 |
| 4 | 21 | 17 min | 22,097,430 | 1,052,000 | 88% | 163,936 bytes on turn 159 |
| 5 | 21 | 16 min | 21,314,305 | 1,015,000 | 87% | 172,908 bytes on turn 180 |
| 6 | 20 | 12 min | 15,441,372 | 772,000 | 86% | 177,177 bytes on turn 199 |

The tokens per turn nearly tripled. The state grew from 13,835 bytes on turn 1, and the tiles grew most, from 42,948 bytes on turn 70 to 66,454 on turn 103, half the state.

The model calls per turn also grew, from 7.6 to 12.7, and each call sends the turn's state again. A window ends after about 17 to 23 million tokens, so later windows play fewer turns.

Each turn's first call, a turn started again included, read 9,472 tokens from the cache, the system prompt and the tools. The rest of its input was new, about 19,000 tokens a turn in start 1 and 61,000 in start 4.

Those first calls' new tokens were 8% to 11% of each start's input tokens, most of what the cache missed. [Ordering the state for the cache](../../../design/agents/prompt.md#across-turns) targets them.

Start 3 ran with the [tiles as rows](../../../design/agents/prompt.md#tile-rows), and with `get_state`'s description no longer asking for a read each turn. On the turn 103 autosave the state fell from 131,625 bytes to 90,037, and the tiles from 66,454 to 24,901. The turn's first model call fell from 53,519 input tokens to 43,030.

The tokens per turn fell by 21%, and the model calls per turn from 12.7 to 10.3, though the state grew again to 107,737 bytes by turn 138. The agent didn't call `get_state` once, as its `read` records show.

In start 4 the Earth satellite project revealed the whole map on turn 140. The tiles grew from 32,874 bytes to 76,359 in one turn, and the state from 107,986 to 155,974.

The map can't grow past that, so the tiles stay near 78,000 bytes, half the state. The tokens per turn nearly doubled, and the model calls per turn grew to 13.3.

In start 5 the model calls per turn fell to 11.8, but each sent 85,884 input tokens on average, and the last ones passed 100,000. In start 6 they fell to 8.9, as the agent took fewer actions while it finished the science victory.

### The game

The agent won by science on turn 200, ahead of India's culture victory, as [play.md](play.md#turns-180-to-200) says. It played 199 turns over 6 starts with no manual help in the game, in 116 minutes, about 35 seconds a turn.

It spent 118,716,137 tokens, about 597,000 a turn with 87% read from the cache, on a ChatGPT Plus plan, so no API cost. Starts 1 to 5 each ended at one of the plan's usage limits. An API price per game needs a run with an API key.

The state grew with each era until the map was revealed, and stayed near 177,000 bytes after:

| Era | Turns | State at the era's start | State at its end |
| --- | --- | --- | --- |
| Ancient | 1 to 30 | 13,835 bytes | 48,597 bytes |
| Classical | 31 to 60 | 49,320 | 79,834 |
| Medieval | 61 to 90 | 79,501 | 123,549 |
| Renaissance | 91 to 114 | 123,183 | 87,948, after the trim on turn 103 |
| Industrial | 115 to 136 | 88,894 | 107,188 |
| Modern | 137 to 160 | 108,952 | 166,581, after the map reveal on turn 140 |
| Atomic | 161 to 185 | 167,676 | 175,426 |
| Information | 186 to 199 | 175,849 | 177,177 |

### Evaluation report

`npm run evaluate -- tmp/mvp-gate` read the six starts' logs. The agent was player 0.

| Turn | Score rank | Score ratio | Science ratio | Culture ratio | Production ratio | Cities | Population |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 50 | 1 | 1.15 | 3.55 | 2.45 | 1.44 | 5 | 21 |
| 100 | 1 | 1.25 | 2.86 | 0.74 | 1.98 | 8 | 63 |
| 150 | 2 | 1.00 | 4.05 | 0.56 | 2.52 | 7 | 78 |
| 200 | 2 | 0.92 | 3.53 | 0.49 | 1.63 | 7 | 90 |

Over the game it took 1,620 actions, and 142 failed, a rate of 8.8%. One turn was forced and 5 were stopped, each by the plan's limit. The input tokens were 596,033 a turn and the output tokens 531.

The state size fit gave 5,518 fixed tokens and 0.400 tokens per byte, over 282 turn messages. The state on turn 200 is missing, as the game ended before the agent's turn.

### Play

Where the agent's play fell short, by turns, is in [play.md](play.md).

## Method

1. Start the preset with `npm run preset -- mvp-gate`, with the limits in [Setup](#setup), and start a run with a model, as [design/testing.md](../../../design/testing.md#bridge-runs) says.
2. At each pause, note the turn and the cause, and copy that start's log, metrics, and replay files into one folder. Start a run again on the loaded game, or after a fix, load the autosave of the turn before the bug.
3. Count the builder charges from the `action` records of `unit_action`, by their `action` argument.

## Results

- **Start 1.** Turns 1 to 70, stopped by the plan's usage limit, with no `ERROR` lines. Run on Windows on 2026-12-05.
- **Start 2.** Turns 70 to 103, stopped by the plan's usage limit, with no `ERROR` lines, at 700,000 tokens per turn. Run on Windows on 2026-12-05.
- **Start 3.** Turns 103 to 138, stopped by the plan's weekly usage limit, with no `ERROR` lines, at 554,000 tokens per turn with the tiles as rows. Run on Windows on 2026-12-06.
- **Start 4.** Turns 138 to 159, stopped by the plan's usage limit, with no `ERROR` lines and one forced turn, at 1,052,000 tokens per turn once the map was revealed. Run on Windows on 2026-12-06.
- **Start 5.** Turns 159 to 180, stopped by the plan's usage limit, with no `ERROR` lines and no forced turn, at 1,015,000 tokens per turn. Run on Windows on 2026-12-06.
- **Start 6.** Turns 180 to 200, ended by the agent's science victory, with no `ERROR` lines and no forced turn, at 772,000 tokens per turn. Run on Windows on 2026-12-06.
- **Baseline.** Score rank 2 on turn 200, with a score ratio of 0.92, a science ratio of 3.53, and a failed action rate of 8.8%, over 118,716,137 tokens.

Date checked: running game on Windows on 2026-12-06.
