# MVP gate play

Status: confirmed. Seen in a running game on Windows, and checked against the logs.

Where the agent's play fell short in the [MVP gate run](README.md), by turns. Each points to a [decision helper](../../../design/decision-support/helpers.md#candidate-helpers) or a [concept guide](../../../design/knowledge-files.md#layers).

## Questions

None open.

## What we know now

### Turns 1 to 103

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

The agent wasn't told its civ's and leader's abilities, and it found the district bonus through `add_production`. The plan for that is in [knowledge-files.md](../../../design/knowledge-files.md#civ-notes).

### Turns 103 to 138

The Khmer attacked on turn 105, with Cahokia, a city-state they are suzerain of. They made peace on turn 112, and attacked again near turn 133. The agent was far enough in the lead that the war set it back little, but a stronger rival would have.

- **Foresight.** The agent started walls in its cities on turn 106, once the Khmer were inside its borders, and Texcoco, a large city, fell on turn 108.
- **City attacks.** The agent used `city_attack` 13 times, against 2 tries in turns 1 to 103. In the second war a privateer from a great admiral and Tlacopán's shots held the Khmer off.
- **Garrisons.** The agent still forgot units fortified in its cities, which could have joined the fights.
- **Upgrades.** A pike and shot sat fortified in a city instead of upgrading to an AT crew, which would have beaten the Khmer units quickly. Its old units barely hurt the Khmer line infantry.
- **Targets.** The agent didn't pick its targets by a plan. In the first war it should have killed the bombards first, since its units hurt them badly, and the line infantry can't threaten a city whose walls stand. Which enemy units to kill first depends on the fight.
- **Counterattacks.** The agent never went on the offensive. It couldn't take a city, but pillaging the Khmer would have given it resources and drawn their troops away.

### Turns 138 to 159

The Khmer had no units left to attack with, but they refused peace. The agent offered it 13 times, and `propose_peace` can't offer anything in return, as the [phase 5 scope](../../../roadmap/phase-5/README.md#scope) says.

- **Spaceports.** The agent built each space project in the capital's spaceport, and built no other. The exoplanet expedition goes faster with projects in several spaceports at once, so the agent should build them before it gets there. It prepared too late here too, as with its walls.
- **Research grants.** The agent started the campus research grants project 22 times. It builds science, but the land was little improved, and a few cities building builders would have helped.
- **Builders.** The agent kept builders waiting for the Royal Society, to spend their charges on the Mars colony. It still needs the exoplanet tech, so the projects would wait anyway.

  The builders would do more improving the land for growth and production, while the projects finish at their normal pace.

### Turns 159 to 180

The agent built a spaceport in a second city, finished the third of the four science victory stages, and stopped keeping builders for the Mars colony. India, player 1, is the threat now: its tourists grew from 27 of the 125 it needs to 55 of 144, and its score passed the agent's, 956 to 924.

- **Expansion.** The agent founded no city after turn 71. With more cities near its own, it could have settled aluminum, which the player reports speeds the exoplanet expedition, and held its loyalty better. By now a new city would flip in a few turns.
- **Archaeologists.** No action lets an archaeologist excavate an antiquity site, so the agent can't take artifacts, which a culture victory needs. The [artifacts choice](../../choices/artifacts.md) only answers a dig the player started.
- **Rivals' victories.** On turn 176 the culture victory screen gave India 34 turns to win, and the state had the same `turnsToVictory`. The agent never named India's tourists or culture in its reasons, so it didn't weigh how close India was to winning.

### Turns 180 to 200

The agent won by science on turn 200, with 26 of the 25 light years. India ended with 111 of the 140 tourists it needed, the closest rival to a victory, and a higher score, 1,089 to 1,004.

- **India.** The agent saw that India was close to a culture victory and slowed it. It turned down open borders to keep India's tourism down, took a policy against India's rock bands, and took a dedication for more tourism of its own.
- **Loyalty.** Tlacopán lost 8.7 loyalty a turn. The agent fixed it with the Bread and Circuses project and the Praetorium policy, and the city gained 9.3 a turn. The project works, but the city's production went to it instead of research.

### Takeaway

Across the game the agent found the actions it needed, but took them late: walls once the Khmer were inside its borders, spaceports once the exoplanet expedition was near, and loyalty fixes once the loss had started.

It stopped expanding on turn 71, and by turn 180 a new city near aluminum would have flipped.

The native AI on Prince didn't punish that, and a harder difficulty would.

## Method

1. Watch the game during each start, and note where the agent's play falls short.
2. Check each note against the start's `action` records and the reasons and journal entries in its log.

## Results

- **Turns 1 to 200.** Seen in the game and checked against the logs of the six starts in [README.md](README.md#pauses). Run on Windows from 2026-12-05 to 2026-12-06.

Date checked: running game on Windows on 2026-12-06.
