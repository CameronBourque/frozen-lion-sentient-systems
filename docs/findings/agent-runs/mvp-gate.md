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

The first start played 70 turns in 27 minutes and spent 17,357,966 tokens. That was one fresh 5-hour usage window, and about 15% of the plan's weekly usage. It logged no `ERROR` lines and no forced turns.

### Play

These are where the agent's play fell short in turns 1 to 70, seen in the game. Each points to a [decision helper](../../design/decision-support/helpers.md#candidate-helpers) or a [concept guide](../../design/knowledge-files.md#layers).

- **Settling.** The agent settled sites where the new city loses loyalty from its founding, which the game's settler lens shows. It also didn't weigh fresh water or the coast, which set a city's housing, so a city with no water grows slowly.
- **Threats.** The agent attacked barbarians only once they crossed its borders. It let weak units close in, and didn't chase a barbarian scout that had found a city. A scout that gets back to its camp sends waves of units until the camp is cleared.
- **Attacks from the fog.** The agent lost a scout that it left to heal on a tile in range of archers it couldn't see, and they shot it until it died. A player gets a notification for each attack, and the animation shows the attacker before the fog hides it. The agent got neither.
- **Garrisons.** Units fortified in a city stayed there until a threat came. Outside a loyalty problem, they watch better from the edges of the land.
- **Builders.** The agent improved few tiles. Of its 26 builder charges, 12 went to `add_production` on districts, which the Aztecs' ability allows, and 14 to improvements.

The agent wasn't told its civ's and leader's abilities, and it found the district bonus through `add_production`. The plan for that is in [knowledge-files.md](../../design/knowledge-files.md#civ-notes).

## Method

1. Start the preset with `npm run preset -- mvp-gate`, with the limits in [Setup](#setup).
2. At each pause, note the turn and the cause, and copy that start's log, metrics, and replay files into one folder. Start the bridge again on the loaded game, or after a fix, load the autosave of the turn before the bug.
3. Count the builder charges from the `action` records of `unit_action`, by their `action` argument.

## Results

- **Start 1.** Turns 1 to 70, stopped by the plan's usage limit, with no `ERROR` lines. Run on Windows on 2026-12-05.

Date checked: running game on Windows on 2026-12-05.
