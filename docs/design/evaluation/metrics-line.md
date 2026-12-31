# Metrics line

The numbers the bridge records for every living major player at the start of each game turn, for the [game review](../decision-support/game-review.md). How the review judges them is in [measures.md](measures.md).

When the first agent starts a game turn, before its model plays, the bridge writes one metrics line for each living major player to a file next to the game's [log file](../core/bridge/logs.md), with the same name and the ending `.metrics.jsonl`. The two files of a game pair up by name. A line holds these numbers:

- the turn, the point, the time of the write, the era, and the game's checkpoint ID,
- the score and its 7 categories, as the Score tab shows them,
- science, culture, and faith per turn, the gold balance, and gold per turn both before and after upkeep,
- production and food per turn, summed over the player's cities,
- favor and favor per turn, with Gathering Storm,
- military strength,
- the number of cities, the total population, and the number of techs and civics researched,
- era score, the age the player is in: dark, normal, golden, or heroic, and the era scores the next ages need,
- progress toward each victory, as the [victories](../../findings/state/victories/README.md) section of the state reads it.

Each line is a few hundred bytes, so a full game with eight players stays a few megabytes. Most numbers come from the same calls as the [scoreboard](../../findings/state/scoreboard.md) and the victories section.

## Call

The scoreboard gives the leader panel's numbers only for players the agent has met, so the metrics line needs a core mod call of its own that reads them for every player.

That call is `SentientSystems_GetMetrics()` in `Scripts/Metrics/SentientSystemsCore_Metrics.lua`. It lists every living major player in ID order, with the score and its categories by type, beside the game's [checkpoint ID](../core/mod/game.md#checkpoint-id).

The bridge reads it with `readMetrics(client)` in `src/metrics/metrics.ts`, through the [stash](../core/mod/json.md#stash).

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
- **Domination.** The other major players' original capitals that the player holds, out of all of them, and whether the player holds their own. The victory needs every one, as [domination.md](../../findings/state/victories/domination.md#what-we-know-now) says.
- **Religion.** The living major players that follow the player's religion in most of their cities, out of all of them.
- **Diplomatic.** The diplomatic points out of the points needed, with Gathering Storm.

Numbers the line already holds, such as techs and military strength, aren't repeated. `victories` is left out when no victory is left, as the JSON writes an empty table as a list.

## Turns and failures

The checkpoint ID is the one that the game's next save will take. Turns repeat after a reload, but each load gives the game a new ID, so the review follows only the lines of the [branch that finished](branch.md) the game.

A line has no ID when the core mod couldn't write one, or when it is from before the IDs.

Each line's `point` says when it was written. `start` lines come when the first agent starts a game turn, so a game's lines begin at its first turn, and a log that starts after a load begins at the loaded turn.

`final` lines come once when the bridge stops, for the turn the game is on then, so the last turn of a run has its numbers after the agent played.

When a team won the game, each `final` line also holds its `ending`: the victory's type, and whether the line's player won it. These lines hold the checkpoint ID that the win used, not the game's next one. A player defeated before the end has no line, since the lines list the living players.

Every line of one write has the same `time`, so the evaluator can tell two writes of one turn apart.

A game turn writes its `start` lines once in a [run](../agents/turn-loop/stopping.md), however many agents play it. `turnSignal` in `src/agents/turn-signal.ts` keeps the turns written, one set for all the agents. A turn joins the set before its write starts, because two agents can start at once.

With turns one at a time, a later agent's line shows its numbers when the first agent started, not when its own turn began.

A turn that the game starts again, after it cancels the end turn, writes none, as the agent has already played part of it.

A load starts the set over, so the loaded turn and the turns after it write their `start` lines again. An autosave can finish before its own turn's lines are written, and those lines then aren't on the loaded save's branch.

A save can also come from the middle of a turn, and the loaded turn's new lines then show the game as it was there. The review reads one whole write for each turn and point, so a player who left the game drops out of a replayed turn. [branch.md](branch.md#what-counts) says which write.

A load starts new files, so the replay is often in a later file, and the evaluator [joins a game's files](skill-measure/report.md#files-read) in the order they started.

The file holds the writes in the order they were made, so the evaluator goes by their place in the file, whatever their `time`.

The game updates the score categories at once and the score only when it processes the turn, as [scoreboard.md](../../findings/state/scoreboard.md#score-tab) says.

At the start of a turn the game has processed both, so the score and its categories agree. A `final` line comes in the middle of a turn, so the categories of the agent's own line can add up to more than its score.

When the metrics can't be read or written, or there is no log file to put them next to, the bridge logs `metrics_failed` as a warning and writes no lines for that turn, so the game goes on.

## Open questions

- How does the game's progress for culture and science follow the counts? [culture.md](../../findings/state/victories/culture.md#questions) and [science.md](../../findings/state/victories/science.md#questions) ask. The counts and the numbers needed give the distance to each victory without it.

## Decisions

| Decision | Reason |
| --- | --- |
| The bridge writes a metrics line for each player on each turn | The lines are small, and they show where the agent fell behind without the full state |
| The lines are written when the first agent starts a game turn, and once more when the bridge stops | Every game starts from its first turn, and the score and its categories agree. The stop keeps the last turn's numbers after the agent played |
| One write for each game turn, not one for each agent | A write already has a line for every player, so a second agent's write would repeat it. One write also compares the players at the same moment |
| Each line carries its point and the time of its write | A turn can have a start write, a replay after a load, and a final write, and the evaluator needs to keep them apart |
| The review reads one whole write of each turn and point, and orders the writes by their place in the file | A player who left drops out of a replayed turn. The file's order can't move with the clock, as a `time` can |
| A turn started again keeps the `start` lines it already has | The agent has played part of it, so a second write would label a mid-turn reading as the start |
| A loaded turn always writes its `start` lines again | The bridge can't tell whether the save has the first ones on its branch. The review can, and it reads the first ones when they are |
| The metrics include players the agent has not met | The agent never reads the file during the game, and the review needs every player to rank the agent |
| Each line carries a checkpoint ID | After a reload, the review follows the branch that finished the game |
| The ID comes from the metrics call, not from a read of its own | A save between two reads would give the numbers the ID of the save after it |
