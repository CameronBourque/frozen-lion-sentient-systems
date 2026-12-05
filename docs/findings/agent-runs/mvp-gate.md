# MVP gate run

Status: open. The run of the phase 2 [MVP gate](../../roadmap/phase-2/mvp-gate.md), in progress in a running game on Windows. The agent plays the Aztecs under Montezuma.

How the agent plays a full game on the MVP gate preset: what stopped each start of the bridge, and where its play fell short.

## Questions

1. How does the game end, and what are the numbers per turn and the evaluation report? The run is not finished.

## What we know now

### Setup

The game is the MVP gate preset in [design/testing.md](../../design/testing.md#presets), started with `npm run preset -- mvp-gate`. The model is `gpt-6.2-sol` on a ChatGPT Plus plan, in the subscription token mode, with low effort, as in the [smoke test](smoke-test.md#setup).

The bridge runs with `logLevel: decisions`, `tokensPerRun` at 50,000,000, and `tokensPerTurn` at 4,000,000.

### Pauses

| Start | Turns | What stopped it |
| --- | --- | --- |
| 1 | 1 to 70 | The plan's usage limit, during turn 70 |
| 2 | 70 to 103 | The plan's usage limit, during turn 103 |

Neither start logged an `ERROR` line or a forced turn. Each used up one fresh 5-hour usage window. The first also used about 15% of the plan's weekly usage.

| Start | Turns played | Time | Tokens | Tokens per turn | Read from the cache | State at the end |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | 70 | 27 min | 17,357,966 | 248,000 | 83% | 90,238 bytes on turn 70 |
| 2 | 33 | 23 min | 23,104,621 | 700,000 | 89% | 131,625 bytes on turn 103 |

The tokens per turn nearly tripled. The state grew from 13,835 bytes on turn 1, and the tiles grew most, from 42,948 bytes on turn 70 to 66,454 on turn 103, half the state.

The model calls per turn also grew, from 7.6 to 12.7, and each call sends the turn's state again. A window ends after about 17 to 23 million tokens, so later windows play fewer turns.

### Play

These are where the agent's play fell short in turns 1 to 103, seen in the game. Each points to a [decision helper](../../design/decision-support/helpers.md#candidate-helpers) or a [concept guide](../../design/knowledge-files.md#layers).

- **Settling.** The agent settled sites where the new city loses loyalty from its founding, which the game's settler lens shows. It also didn't weigh fresh water or the coast, which set a city's housing, so a city with no water grows slowly.
- **Threats.** The agent attacked barbarians only once they crossed its borders. It let weak units close in, and didn't chase a barbarian scout that had found a city. A scout that gets back to its camp sends waves of units until the camp is cleared.
- **Attacks from the fog.** The agent lost a scout that it left to heal on a tile in range of archers it couldn't see, and they shot it until it died. A player gets a notification for each attack, and the animation shows the attacker before the fog hides it. The agent got neither.
- **Garrisons.** Units fortified in a city stayed there until a threat came. Outside a loyalty problem, they watch better from the edges of the land.
- **Builders.** The agent improved few tiles. Of its 56 builder charges, 30 went to `add_production` on districts, which the Aztecs' ability allows, and 26 to improvements.
- **War.** The agent fought badly in its wars, and lost nothing only because the native AI fought badly too. It upgraded units only once a fight had started, too late to help. It tried `city_attack` twice in the whole run, and once it failed, though enemies were often in a city's range.
- **Units on the move.** A unit following a path to a far tile doesn't block the end of the turn, so the agent didn't look at it. A crossbowman on the move could have shot an enemy as it came close, and wasn't used.
- **Loyalty.** A city started losing loyalty. The agent's fixes were good, but came only once the loss had started.
- **Expansion.** The agent stopped founding cities after its 8th, on turn 71, though the game favors wide empires.
- **Rivals.** By turn 103 the Khmer looked likely to attack soon, and the agent wasn't preparing or watching for it.

The agent wasn't told its civ's and leader's abilities, and it found the district bonus through `add_production`. The plan for that is in [knowledge-files.md](../../design/knowledge-files.md#civ-notes).

## Method

1. Start the preset with `npm run preset -- mvp-gate`, with the limits in [Setup](#setup).
2. At each pause, note the turn and the cause, and copy that start's log, metrics, and replay files into one folder. Start the bridge again on the loaded game, or after a fix, load the autosave of the turn before the bug.
3. Count the builder charges from the `action` records of `unit_action`, by their `action` argument.

## Results

- **Start 1.** Turns 1 to 70, stopped by the plan's usage limit, with no `ERROR` lines. Run on Windows on 2026-12-05.
- **Start 2.** Turns 70 to 103, stopped by the plan's usage limit, with no `ERROR` lines, at 700,000 tokens per turn. Run on Windows on 2026-12-05.

Date checked: running game on Windows on 2026-12-05.
