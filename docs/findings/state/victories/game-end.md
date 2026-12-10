# Game end

Status: open. A victory is confirmed in a running game: a culture victory on turn 91 fired `Events.TeamVictory` in the core mod's UI state, and the calls that say who won and how matched the victory screen. A defeat has not been seen yet.

How the game reports its end, as the end-of-game screen in `Base/Assets/UI/EndGame/EndGameMenu.lua` reads it. The core mod's lines for it are in [lines.md](../../../design/core/mod/lines.md#game-over-lines).

## Questions

1. Does an agent eliminated before any team wins fire `Events.PlayerDefeat`, and does a team's victory fire it for the losers too?

## What we know now

- **The victory event.** `Events.TeamVictory` reaches the core mod's UI state, and `GameInfo.Victories` reads its victory argument as the right row.
- **The events.** `EndGameMenu.lua` listens for `Events.TeamVictory(team, victory, eventID)` and `Events.PlayerDefeat(player, defeat, eventID)`, outside the tutorial ruleset.

  `OnTeamVictory` reads the victory as `GameInfo.Victories[victory].VictoryType`, and `OnPlayerDefeat` the defeat as `GameInfo.Defeats[defeat].DefeatType`. Each falls back to `VICTORY_DEFAULT` or `DEFEAT_DEFAULT` when the table has no row.
- **The pause.** `OnTeamVictory` calls `UI.SetPauseEventID(eventID)`, and the game stays paused until the player closes the screen. No turn signal comes while it shows.
- **The winner.** `Game.GetWinningTeam()` returns two values: the winning team and the victory's index in `GameInfo.Victories`. On the turn 91 save, it returned `0, 3`, and `GameInfo.Victories[3]` is `VICTORY_CULTURE`.
- **The progress.** The winner's `Game.GetVictoryProgressForTeam` for the victory it won is `1`. The losing AI's was 0.048.
- **The end turn.** `Game.GetGameEndTurn()` returned 251 on the same save, the turn a score victory would come on.

## Method

1. With the end-of-game screen up, run in the core mod's UI state through the tuner: `local team, victory = Game.GetWinningTeam(); print(team, victory, GameInfo.Victories[victory].VictoryType)`.
2. For the events, load the autosave from the turn before the end and start a run with no model, as [design/testing.md](../../../design/testing.md#bridge-runs) says. The bridge log shows the `game_over` line, or `agent_defeated` for a defeat.

## Results

- **The live check from the turn 91 autosave.** The bridge ended turn 91 with `--end-turn-only`, and the core mod printed `GAME_OVER 91 VICTORY_CULTURE 0`. The bridge stopped, and its `final` metrics lines gave player 0 `won: true` and player 1 `won: false`.

- **The victory screen on turn 91.** `Game.GetWinningTeam()` returned `0, 3`, for player 0's culture victory. Player 0's culture progress was `1`, and the scores were 586 to 260. `ContextPtr:IsHidden()` in `EndGameMenu` was false.

Date checked: game files and a running game on Windows on 2026-12-04.
