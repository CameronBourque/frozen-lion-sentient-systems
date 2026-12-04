# Replay data

Status: open. The data sets, their values, and the turns they cover are confirmed on turn 91 of a culture victory, after many reloads, and the core mod's call reads them. A game that starts after turn 1 has not been checked.

The calls behind the Graphs tab of the end screen, in `Base/Assets/UI/EndGame/EndGameReplayLogic.lua`. The core mod reads them as [replay-data.md](../../design/evaluation/replay-data.md) says.

## Questions

1. In a game that starts in a later era, are the keys of a player's values still game turns?
2. Do the counts that stayed empty in a peaceful game, such as wars declared and combats, fill in a game with a war?

## What we know now

- **The calls.** `GameSummary.GetDataSetCount()` gives the number of data sets, numbered from 0. `GetDataSetName`, `GetDataSetDisplayName`, `GetDataSetVisible`, and `HasDataSetValues` take the number.

  `GameSummary.CoalesceDataSet(index, firstTurn, lastTurn)` gives a table of each player's values by turn. The Graphs tab passes `GameConfiguration.GetStartTurn()` and `Game.GetCurrentGameTurn()`, and plots each key as a game turn.
- **Where it works.** `GameSummary` is there in the core mod's UI state and in `EndGameMenu`, at any point in the game, not only on the end screen.
- **The data sets.** There are 24. 15 had values on turn 91 of a peaceful game: science, culture, and faith per turn, gold, score, era score, and the totals of cities built, buildings, districts, wonders, great people, governors, governor titles, religions founded, and pantheons founded.

  The other 9 had none: wars declared, wars against the player, wars won, combats, cities captured, lost, and destroyed, and units destroyed in total and the player's own. `GetDataSetVisible` is false for pantheons founded and wars won, and the Graphs tab hides them.
- **The values.** The per-turn yields have a value on every turn, and their numbers aren't rounded, such as 101.8203125 science. Some totals have no value on turn 1, such as great people, and some have none on the current turn.
- **Players.** The values cover the major players and one more player with ID 62, whose values were all 0 except a score of 77. `IsMajor()` is false for it, so the core mod's call leaves it out. The end screen skips barbarians.
- **Reloads.** The data covered turns 1 to 91 after the run reloaded earlier saves many times, with one value a turn. So the save carries it, and it holds the turns of the branch that was loaded last.

## Method

1. With a game loaded, run in the core mod's UI state through the tuner: for each data set, print its name, `HasDataSetValues`, and for each player in `CoalesceDataSet(i, GameConfiguration.GetStartTurn(), Game.GetCurrentGameTurn())`, the count of values and the last turn and value.
2. Compare a data set's last values with the matching graph on the end screen.

## Results

- **The turn 91 victory screen.** Player 0's last culture was 160.9, and its last score 586, the same as `GetScore()`. Player 1's were 33.8 and 260, also the same as `GetScore()`.

- **The live check from the turn 91 autosave.** The bridge ended turn 91 with `--end-turn-only` and stopped on the victory. Its `.replay.json` held turns 1 to 91 and the 15 data sets with values, for players 0 and 1 only, in 25.8 KB. The last science, culture, and score matched the probe's.

Date checked: game files and a running game on Windows on 2026-12-04.
