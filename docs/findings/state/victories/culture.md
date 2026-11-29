# Culture victory

Status: open. The Culture tab's details are in the state and read on a save at turn 403, where the numbers match the screenshots. The game's culture progress doesn't follow the tourist counts in a way we know.

The calls the culture part of the victories section and the culture metrics use, as the Culture tab of World Rankings shows them. The Overall tab is in [overall.md](overall.md).

## Questions

1. What does `Game.GetVictoryProgressForTeam` give for culture? It isn't the visiting tourists over the number needed: on turn 114 the agent had 71 of 111 and progress 0.773, and on turn 115 73 of 117 and 0.781. A player with 1 or 12 visiting tourists had 0.01 or 0.12.
2. Do the visiting tourists that a player drew from a civ go away when that civ is eliminated? A search summary of fan wikis says so, untested. The review would then see a player's visiting tourists drop with no fault of its own.

## What we know now

- **Tourists.** `GatherCultureData`, in `WorldRankings.lua` lines 1656 to 1714, reads `GetStaycationers` (the domestic tourists) and `GetTouristsTo` (the visiting tourists). The tourists needed are one more than the most domestic tourists of any player on another team.

  For the viewing player that was 4, since the most among the others is 3, and for each other player it was 3020, the viewing player's 3019 plus one. Every player's row shows them, including one that hasn't been met.
- **Victory.** A player wins once their visiting tourists exceed the most domestic tourists of any rival, so once they reach the number needed.
- **Visitors from you.** `GetTouristsFrom` and `GetTouristsFromTooltip` of the viewing player, for each other player, give the number and the tooltip of the icon, which show for every player too.

  The state's `tourismBreakdown` is the tooltip's lines without icons, such as `Tourism: 73 (current)` and `Overall Tourism Reduced 0% for Different Governments`. It is the game's English text, as no call gives the parts.
- **Turns and dominance.** `GetTurnsUntilVictory` is -1 when no player is on course.

  `IsDominantOver` gives who is culturally dominant over whom, which `GetCulturalVictoryAdditionalSummary` in `WorldRankings_Expansion2.lua` shows as the counts of civs the player dominates and that dominate them, and for another player whether you or they dominate.

  The state gives these only for a player that has been met.

## Method

1. Do step 1 of the [Overall tab's method](overall.md#method), sending `SentientSystemsCore_StateVictoriesCulture.lua` before `SentientSystemsCore_StateVictories.lua` without its `SentientSystems_Include` lines.
2. Compare each row of the Culture tab, and each tooltip, with the state's keys.

## Results

- **The Culture tab on turn 403.** The player had 3019 domestic tourists, and needed 4. The others had 0 to 3 and needed 3020, and the tooltip lines for a player that hasn't been met matched the screen.
- **The metrics on turn 114, with 12 major players.** The number needed was 111 for the agent, one more than player 3's 110 domestic tourists, and 301 for the others, one more than the agent's 300.

Date checked: game files and a running game on Windows on 2026-10-30, and the metrics on 2026-11-28.
