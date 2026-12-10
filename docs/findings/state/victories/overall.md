# Overall tab

Status: open. The `victories` section of `SentientSystems_GetState`, the progress toward each victory in the order of the Overall tab of World Rankings, is confirmed in a game with Gathering Storm on turn 403 with 20 players: the order of all five victories and the tooltips match the Overall tab.

The victory metrics match the section on a save at turn 115. A team game has not been compared.

The calls the victories use, as the Overall tab in `WorldRankings.lua` and its Gathering Storm replacement, `WorldRankings_Expansion2.lua`, show them. Each victory's own tab is in its file in the [victories index](README.md). See [design/core/mod/state.md](../../../design/core/mod/state.md).

## Questions

1. How are the teams of a team game listed? The tab ranks teams, and the state lists each player with their own numbers.
2. Does it matter that the Culture, Domination, and Religion tabs order players differently from the Overall tab? They sort by tourists over the number required, captured capitals, and civs converted. The state keeps the Overall order for every victory.

## What we know now

- **Victories.** `ViewOverall`, lines 608 to 647, lists science, culture, domination, and religion when `Game.IsVictoryEnabled` is true for `VICTORY_TECHNOLOGY`, `VICTORY_CULTURE`, `VICTORY_CONQUEST`, and `VICTORY_RELIGIOUS`, and then the custom victories.

  Gathering Storm adds `VICTORY_DIPLOMATIC` to `g_victoryData`, which the Diplomacy tab and the Overall tab use. `GameInfo.Victories` also has `VICTORY_SCORE` and `VICTORY_DEFAULT`, which have no ranking.
- **Order.** `PopulateOverallInstance`, lines 649 to 877, ranks the teams that `Game.GetVictoryProgressForTeam(victoryType, teamID)` answers for, since it answers nil for a team that can't win, such as a city-state.

  It sorts by that progress, then by the two tooltip numbers, then by the highest `GetScore()`, then by the lower team ID.
- **The tooltip numbers.** `g_victoryData`, lines 24 to 66, holds the numbers for each victory:

  - Science: techs researched and science per turn.
  - Culture: tourism and culture per turn.
  - Domination: military strength without the treasury.
  - Religion: cities following the player's religion and faith per turn.
  - Diplomatic: the diplomatic points of `GlobalParameters.DIPLOMATIC_VICTORY_POINTS_REQUIRED`.

  The tooltip rounds to the tenth, and leaves out the second line when it equals the first.
- **Unmet players.** `PopulateOverallPlayerIconInstance` gives an icon the leader tooltip, which for a player that hasn't been met has no name or numbers.

  The state gives such a player `unmet`, no ID, and only the keys that the victory's own tab shows for every player, which each victory's file lists.
- **Progress.** The ring of each icon is filled to `TeamScore`, the progress from 0 to 1. The state rounds it to the nearest thousandth, since the game's float comes back as `0.10000000149`.

  How the game counts it differs by victory, and each victory's file says what is known.

## Method

1. Send `SentientSystemsCore_Victories.lua` and `SentientSystemsCore_StateVictories.lua` through the tuner as in [choices/production.md](../../choices/production.md#method), step 4, then `print(SentientSystems_EncodeJson(SentientSystems_GetVictoryState(Players[Game.GetLocalPlayer()])))`.
2. Open World Rankings, **Overall**, and compare the order of the icons of each victory and each tooltip with the state's.
3. For the metrics, set `turnsPerSession` to `1` in the config file, and start a run with no model, as [design/testing.md](../../../design/testing.md#bridge-runs) says. Compare the agent's line in the `.metrics.jsonl` file with the state's victories section on the same turn.

## Results

A single-player game with Gathering Storm, on turn 403 with 20 players, in `SentientSystemsCore_State`:

- **The section on the save.** Science, culture, domination, religion, and diplomatic each listed 18 players, 11 of them the player and players they had met, with their numbers, and 7 as `unmet`. Diplomatic gave the met players 2 points of 20, and the player 1.
- **The Overall tab's icons for each victory, in order.** Science, culture, domination, religion, and diplomatic matched the screen icon for icon, including where the unmet players sit, with the player first or, for diplomatic, last at 1 point and Zulu first at 2.
- **The tooltips.** Technologies researched 1 and science per turn 3.5, tourism 0 and culture per turn 1.9, military strength 7, faith per turn 0 with 0 converted cities, and diplomatic points 2/20 matched the state's numbers for those civs.

A single-player game with Gathering Storm, on turn 114 with 12 major players, through `SentientSystems_GetMetrics` after one agent turn, and again on turn 115 beside `SentientSystems_GetState`:

- **Every player.** Each of the 12 lines had all five victories.
- **The agent on turn 115.** The metrics matched the state's victories section: science 0.25 with 2 of 4 stages done, culture 0.781 with 73 of 117 visiting tourists and 313 domestic, domination 0.083 with its own capital, religion 0, and diplomatic 0.9 with 18 of 20 points.

Date checked: game files and a running game on Windows on 2026-10-30, and the metrics on 2026-11-28.
