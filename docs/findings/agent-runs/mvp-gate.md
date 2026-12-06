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
| 3 | 103 to 138 | The plan's weekly usage limit, during turn 138 |
| 4 | 138 to 159 | The plan's usage limit, during turn 159, on a fresh weekly usage |
| 5 | 159 to 180 | The plan's usage limit, during turn 180 |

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

The tokens per turn nearly tripled. The state grew from 13,835 bytes on turn 1, and the tiles grew most, from 42,948 bytes on turn 70 to 66,454 on turn 103, half the state.

The model calls per turn also grew, from 7.6 to 12.7, and each call sends the turn's state again. A window ends after about 17 to 23 million tokens, so later windows play fewer turns.

Each turn's first call, a turn started again included, read 9,472 tokens from the cache, the system prompt and the tools. The rest of its input was new, about 19,000 tokens a turn in start 1 and 61,000 in start 4.

Those first calls' new tokens were 8% to 11% of each start's input tokens, most of what the cache missed. [Ordering the state for the cache](../../design/agents/prompt.md#across-turns) targets them.

Start 3 ran with the [tiles as rows](../../design/agents/prompt.md#tile-rows), and with `get_state`'s description no longer asking for a read each turn. On the turn 103 autosave the state fell from 131,625 bytes to 90,037, and the tiles from 66,454 to 24,901. The turn's first model call fell from 53,519 input tokens to 43,030.

The tokens per turn fell by 21%, and the model calls per turn from 12.7 to 10.3, though the state grew again to 107,737 bytes by turn 138. The agent didn't call `get_state` once, as its `read` records show.

In start 4 the Earth satellite project revealed the whole map on turn 140. The tiles grew from 32,874 bytes to 76,359 in one turn, and the state from 107,986 to 155,974.

The map can't grow past that, so the tiles stay near 78,000 bytes, half the state. The tokens per turn nearly doubled, and the model calls per turn grew to 13.3.

In start 5 the model calls per turn fell to 11.8, but each sent 85,884 input tokens on average, and the last ones passed 100,000.

### Play

These are where the agent's play fell short in turns 1 to 103, seen in the game. Later turns follow in [turns 103 to 138](#turns-103-to-138), [turns 138 to 159](#turns-138-to-159), and [turns 159 to 180](#turns-159-to-180). Each points to a [decision helper](../../design/decision-support/helpers.md#candidate-helpers) or a [concept guide](../../design/knowledge-files.md#layers).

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

#### Turns 103 to 138

The Khmer attacked on turn 105, with Cahokia, a city-state they are suzerain of. They made peace on turn 112, and attacked again near turn 133. The agent was far enough in the lead that the war set it back little, but a stronger rival would have.

- **Foresight.** The agent started walls in its cities on turn 106, once the Khmer were inside its borders, and Texcoco, a large city, fell on turn 108.
- **City attacks.** The agent used `city_attack` 13 times, against 2 tries in turns 1 to 103. In the second war a privateer from a great admiral and Tlacopán's shots held the Khmer off.
- **Garrisons.** The agent still forgot units fortified in its cities, which could have joined the fights.
- **Upgrades.** A pike and shot sat fortified in a city instead of upgrading to an AT crew, which would have beaten the Khmer units quickly. Its old units barely hurt the Khmer line infantry.
- **Targets.** The agent didn't pick its targets by a plan. In the first war it should have killed the bombards first, since its units hurt them badly, and the line infantry can't threaten a city whose walls stand. Which enemy units to kill first depends on the fight.
- **Counterattacks.** The agent never went on the offensive. It couldn't take a city, but pillaging the Khmer would have given it resources and drawn their troops away.

#### Turns 138 to 159

The Khmer had no units left to attack with, but they refused peace. The agent offered it 13 times, and `propose_peace` can't offer anything in return, as the [phase 5 scope](../../roadmap/phase-5/README.md#scope) says.

- **Spaceports.** The agent built each space project in the capital's spaceport, and built no other. The exoplanet expedition goes faster with projects in several spaceports at once, so the agent should build them before it gets there. It prepared too late here too, as with its walls.
- **Research grants.** The agent started the campus research grants project 22 times. It builds science, but the land was little improved, and a few cities building builders would have helped.
- **Builders.** The agent kept builders waiting for the Royal Society, to spend their charges on the Mars colony. It still needs the exoplanet tech, so the projects would wait anyway.

  The builders would do more improving the land for growth and production, while the projects finish at their normal pace.

#### Turns 159 to 180

The agent built a spaceport in a second city, finished the third of the four science victory stages, and stopped keeping builders for the Mars colony. India, player 1, is the threat now: its tourists grew from 27 of the 125 it needs to 55 of 144, and its score passed the agent's, 956 to 924.

- **Expansion.** The agent founded no city after turn 71. With more cities near its own, it could have settled aluminum, which the player reports speeds the exoplanet expedition, and held its loyalty better. By now a new city would flip in a few turns.
- **Archaeologists.** No action lets an archaeologist excavate an antiquity site, so the agent can't take artifacts, which a culture victory needs. The [artifacts choice](../choices/artifacts.md) only answers a dig the player started.
- **Rivals' victories.** On turn 176 the culture victory screen gave India 34 turns to win, and the state had the same `turnsToVictory`. The agent never named India's tourists or culture in its reasons, so it didn't weigh how close India was to winning.

## Method

1. Start the preset with `npm run preset -- mvp-gate`, with the limits in [Setup](#setup).
2. At each pause, note the turn and the cause, and copy that start's log, metrics, and replay files into one folder. Start the bridge again on the loaded game, or after a fix, load the autosave of the turn before the bug.
3. Count the builder charges from the `action` records of `unit_action`, by their `action` argument.

## Results

- **Start 1.** Turns 1 to 70, stopped by the plan's usage limit, with no `ERROR` lines. Run on Windows on 2026-12-05.
- **Start 2.** Turns 70 to 103, stopped by the plan's usage limit, with no `ERROR` lines, at 700,000 tokens per turn. Run on Windows on 2026-12-05.
- **Start 3.** Turns 103 to 138, stopped by the plan's weekly usage limit, with no `ERROR` lines, at 554,000 tokens per turn with the tiles as rows. Run on Windows on 2026-12-06.
- **Start 4.** Turns 138 to 159, stopped by the plan's usage limit, with no `ERROR` lines and one forced turn, at 1,052,000 tokens per turn once the map was revealed. Run on Windows on 2026-12-06.
- **Start 5.** Turns 159 to 180, stopped by the plan's usage limit, with no `ERROR` lines and no forced turn, at 1,015,000 tokens per turn. Run on Windows on 2026-12-06.

Date checked: running game on Windows on 2026-12-06.
