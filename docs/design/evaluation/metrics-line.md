# Metrics line

The numbers the bridge records for every living major player after each agent turn, for the [game review](../decision-support/game-review.md). How the review judges them is in [measures.md](measures.md).

After each agent turn ends, the bridge writes one metrics line for each living major player to a file next to the game's [log file](../core/logs.md), with the same name and the ending `.metrics.jsonl`. The two files of a game pair up by name. A line holds these numbers:

- the turn, the era, and the checkpoint ID of the turn,
- the score and its 7 categories, as the Score tab shows them,
- science, culture, and faith per turn, the gold balance, and gold per turn both before and after upkeep,
- production and food per turn, summed over the player's cities,
- favor and favor per turn, with Gathering Storm,
- military strength,
- the number of cities, the total population, and the number of techs and civics researched,
- era score, the age the player is in: dark, normal, golden, or heroic, and the era scores the next ages need,
- progress toward each victory, as the [victories](../../findings/state/victories.md) section of the state reads it.

Each line is a few hundred bytes, so a full game with eight players stays a few megabytes. Most numbers come from the same calls as the [scoreboard](../../findings/state/scoreboard.md) and the victories section.

## Call

The scoreboard gives the leader panel's numbers only for players the agent has met, so the metrics line needs a core mod call of its own that reads them for every player.

That call is `SentientSystems_GetMetrics()` in `Scripts/Metrics/SentientSystemsCore_Metrics.lua`. It lists every living major player in ID order, with the score and its categories by type. The bridge reads it with `readMetrics(client)` in `src/metrics/metrics.ts`, through the [stash](../core/mod/json.md#stash).

`GetScore` and `GetCategoryScore` give a player the agent hasn't met the same numbers that the Score tab shows, as [scoreboard.md](../../findings/state/scoreboard.md#score-tab) confirms.

Each group of metrics gets its own file in `Scripts/Metrics/`, and its schema its own file in the bridge's `src/metrics/`, so no one file grows large.

The metrics include players the agent has not met. The agent never reads the metrics file during the game, so the file leaks nothing to the agent's play.

## Yields

Each player's `yields` come from `SentientSystems_GetYieldMetrics` in `Scripts/Metrics/SentientSystemsCore_MetricsYields.lua`, and their schema is `YIELDS` in `src/metrics/yields.ts`.

Science, culture, and faith are the totals that the top bar shows. Production and food are the sums of `city:GetYield` over the player's cities.

Each yield is rounded down to a tenth, as the top bar and the city table of the **Reports** screen show it, so a sum adds up the city table's numbers. Favor is left out without Gathering Storm, whose players have no `GetFavorPerTurn`.

Gold carries both incomes. `gross` is `GetGoldYield`, before upkeep, and `net` is that less `GetTotalMaintenance`, which is the number on the top bar. The review needs both, because a strong economy grows the gross income while it keeps the net income above 0.

## Empire

Each player's `empire` counts come from `SentientSystems_GetEmpireMetrics` in `Scripts/Metrics/SentientSystemsCore_MetricsEmpire.lua`, and their schema is `EMPIRE` in `src/metrics/empire.ts`.

Military strength is `GetMilitaryStrengthWithoutTreasury`, rounded as the leader panel shows it. Population is the sum of `city:GetPopulation` over the player's cities. The tech and civic counts are the rows of the game's tech and civic tables that `HasTech` and `HasCivic` report as researched.

## Era

Each player's `era` comes from `SentientSystems_GetEraMetrics` in `Scripts/Metrics/SentientSystemsCore_MetricsEra.lua`, and its schema is `ERA` in `src/metrics/era.ts`. It uses the same calls as the era part of the state, from [eras.md](../../findings/state/eras.md#era-progress-panel).

The era type is the same for every player. The era score and the age are each player's own, and the thresholds are the era scores that the next normal and golden ages need.

The thresholds are left out in the final era, and the normal one in the Dramatic Ages mode, as the Era Progress panel hides them. The whole `era` is left out without Rise and Fall, whose game has no ages.

## Victories

Each player's `victories` come from `SentientSystems_GetVictoryMetrics` in `Scripts/Metrics/SentientSystemsCore_MetricsVictories.lua`, and their schema is `VICTORY_METRICS` in `src/metrics/victories.ts`.

The rules they share with the state's victories section live in `Scripts/SentientSystemsCore_Victories.lua`.

Each victory that is on and that the player can win has the game's `progress`, and each count sits beside the number the victory needs:

- **Science.** The stages done out of the 3 of the base game or the 4 of Gathering Storm, and with Gathering Storm, the light years out of the player's own total.
- **Culture.** The visiting tourists out of the number needed, one more than the most domestic tourists of any rival, and the player's own domestic tourists, which set the rivals' numbers.
- **Domination.** The other major players' original capitals that the player holds, out of all of them, and `rivalsHoldingCapital`, the other major players that still hold their own.

  A capital that a third player or a free city holds counts in neither capital count. Question 5 of [victories.md](../../findings/state/victories.md#questions) asks which count the victory needs.
- **Religion.** The living major players that follow the player's religion in most of their cities, out of all of them.
- **Diplomatic.** The diplomatic points out of the points needed, with Gathering Storm.

Numbers the line already holds, such as techs and military strength, aren't repeated. `victories` is left out when no victory is left, as the JSON writes an empty table as a list.

## Turns and failures

The checkpoint ID lets the review follow only the lines of the branch that finished the game, because turns repeat after a reload. Phase 2 has no checkpoint IDs, so its lines carry the turn only.

A turn that the game starts again, after it cancels the end turn, writes its lines again. The review keeps the last line for each turn and player.

The score on a line is the one from the start of the turn, and its categories are from the end, because the game updates the categories at once and the score only when it processes the turn. See [scoreboard.md](../../findings/state/scoreboard.md#score-tab). So the categories of the agent's own line can add up to more than its score.

When the metrics can't be read or written, or there is no log file to put them next to, the bridge logs `metrics_failed` as a warning and writes no lines for that turn, so the game goes on.

## Open questions

- Which number stands for progress toward each victory? The victories section of the state has a number for each, and question 1 of [victories.md](../../findings/state/victories.md#questions) asks whether it rises as the screen's rings fill.

## Decisions

| Decision | Reason |
| --- | --- |
| The bridge writes a metrics line for each player on each turn | The lines are small, and they show where the agent fell behind without the full state |
| The metrics include players the agent has not met | The agent never reads the file during the game, and the review needs every player to rank the agent |
| Each line carries a checkpoint ID | After a reload, the review follows the branch that finished the game |
