# Game end

Status: open. A victory is confirmed in a running game: a culture victory on turn 91 fired `Events.TeamVictory` in the core mod's UI state, and the calls that say who won and how matched the victory screen. So is a defeat, of a person, an agent, and a native AI.

How the game reports its end, as the end-of-game screen in `Base/Assets/UI/EndGame/EndGameMenu.lua` reads it. The core mod's lines for it are in [lines/load-and-end.md](../../../design/core/mod/lines/load-and-end.md#game-over-lines).

## Questions

1. Does a team's victory fire `Events.PlayerDefeat` for the losers that are still alive? A score win didn't in one game.

## What we know now

- **The victory event.** `Events.TeamVictory` reaches the core mod's UI state, and `GameInfo.Victories` reads its victory argument as the right row.
- **The events.** `EndGameMenu.lua` listens for `Events.TeamVictory(team, victory, eventID)` and `Events.PlayerDefeat(player, defeat, eventID)`, outside the tutorial ruleset.

  `OnTeamVictory` reads the victory as `GameInfo.Victories[victory].VictoryType`, and `OnPlayerDefeat` the defeat as `GameInfo.Defeats[defeat].DefeatType`. Each falls back to `VICTORY_DEFAULT` or `DEFEAT_DEFAULT` when the table has no row.
- **A defeat before any team wins.** `Events.PlayerDefeat` fired for each of two agents that lost their last unit with no city, on turns 6 and 9. Confirmed, 2026-12-29.
- **A defeated player gets no more turns.** `Events.PlayerTurnDeactivated` fired as an agent was defeated during its turn, before `Events.PlayerDefeat`. `Events.PlayerTurnActivated` never fired for it again, and the rounds went on. Confirmed, 2026-12-30.
- **Whose screen it is.** `OnPlayerDefeat` shows the screen when the defeated player is the local player. In hotseat, it also does for any human. From game files.

  So an agent defeated at its [switch](../../../design/agents/turn-loop/turn-ends.md) showed you the defeat screen, and the round went on behind it. Confirmed, 2026-12-29. By the same check, your own defeat during an agent's switch would show nothing. The agent players mod [changes both](../../../design/agents/cover-and-spectator.md#game-over-screen).
- **The last defeat is a win.** When one player is left, its team wins with `VICTORY_CONQUEST`. `Events.TeamVictory` comes before the `Events.PlayerDefeat` of the last player defeated. Confirmed, 2026-12-30.
- **A win at the turn limit** comes at the start of the turn after the last one, once every switch is over. Seen in one game, 2026-12-30.
- **The pause.** `OnTeamVictory` calls `UI.SetPauseEventID(eventID)`, and the game stays paused until the player closes the screen. No turn signal comes while it shows.
- **The winner.** `Game.GetWinningTeam()` returns two values: the winning team and the victory's index in `GameInfo.Victories`. On the turn 91 save, it returned `0, 3`, and `GameInfo.Victories[3]` is `VICTORY_CULTURE`.
- **The progress.** The winner's `Game.GetVictoryProgressForTeam` for the victory it won is `1`. The losing AI's was 0.048.
- **The end turn.** `Game.GetGameEndTurn()` returned 251 on the same save, the turn a score victory would come on.

## Method

1. With the end-of-game screen up, run in the core mod's UI state through the tuner: `local team, victory = Game.GetWinningTeam(); print(team, victory, GameInfo.Victories[victory].VictoryType)`.
2. For the events, load the autosave from the turn before the end and start a run with no model, as [design/testing.md](../../../design/testing.md#bridge-runs) says. The bridge log shows the `game_over` line, or `agent_defeated` for a defeat.
3. To defeat a player, take its cities and units away in `GameCore_Tuner`:

	```lua
	local player = Players[1]
	for _, city in player:GetCities():Members() do CityManager.DestroyCity(city) end
	for _, unit in player:GetUnits():Members() do UnitManager.Kill(unit) end
	```

## Results

- **The mod's screen in small hosted games,** with one person, two agents, and one native AI, on 2026-12-30:

  | Case | In the seat | Screen |
  | --- | --- | --- |
  | An agent defeated at its switch | That agent | None |
  | A native AI defeated | You | None |
  | You defeated, others alive | An agent | Your defeat |
  | You defeated, which left one agent as the winner | That agent | Your defeat |
  | A native AI wins on score | You | Your defeat, and the AI's win. After **Just One More Turn**, the next round played |
  | You win by conquest | An agent | Your victory |

- **Two agents defeated in one run,** on 2026-12-30, in a hosted game with one person, two agents, and one native AI. GPT-6.2 Sol played both agents on low effort. A script ended the person's turns and defeated each agent right after one of its model calls:

  | Step | What happened |
  | --- | --- |
  | Player 1 defeated on turn 2 | The bridge logged `agent_defeated`, then `turn_cancelled` 51 ms later. It logged no model call or action for player 1 after that |
  | The rest of turn 2 | Player 2 finished its turn, and the round ended |
  | Turn 3 | Only player 2 got a turn, and it played |
  | Player 2 defeated on turn 3 | The core mod printed `NO_AGENTS_LEFT`, and the run stopped with "Every agent was defeated" |
  | Turn 4, with no run | The round went on |
  | A new start on turn 5 | The run stopped at once with the same reason, and spent no tokens |

  No leader screen was open at either defeat, so this didn't check that the bridge closes them.
- **The live check from the turn 91 autosave.** The bridge ended turn 91 with `--end-turn-only`, and the core mod printed `GAME_OVER 91 VICTORY_CULTURE 0`. The bridge stopped, and its `final` metrics lines gave player 0 `won: true` and player 1 `won: false`.

- **The victory screen on turn 91.** `Game.GetWinningTeam()` returned `0, 3`, for player 0's culture victory. Player 0's culture progress was `1`, and the scores were 586 to 260. `ContextPtr:IsHidden()` in `EndGameMenu` was false.

Date checked: game files and a running game on Windows on 2026-12-04, and the defeats on 2026-12-29 and 2026-12-30.
