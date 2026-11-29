# Domination victory

Status: confirmed. The Domination tab's details are in the state and read on a save at turn 403, where the numbers match the screenshots. The game's progress follows the capitals a player holds, on a save at turn 114.

The calls the domination part of the victories section and the domination metrics use, as the Domination tab of World Rankings shows them. The Overall tab is in [overall.md](overall.md).

## Questions

None open.

## What we know now

- **Capitals.** `ViewDomination`, lines 1812 to 1882, lists a player only if `GetCapitalCity` isn't nil, and walks `GetCities():Members()` for cities whose `IsOriginalCapital` is true and whose `GetOriginalOwner` is a major player.

  The player has their own original capital when the owner is themselves and has captured it otherwise.
- **Victory.** The domination victory needs every original capital in the game. A rival that loses its capital to a third player still leaves that capital to take.
- **Progress.** `Game.GetVictoryProgressForTeam` is the original capitals the player holds, their own included, over the number of major players.
- **Unmet owners.** A captured capital of a player that hasn't been met shows as a question mark. The state counts it in `capitalsCaptured` and leaves its owner out of `capturedCapitals`.

  The row of a player that hasn't been met shows the same count, the original capital marker, and the icons of the captured capitals.

## Method

1. Do step 1 of the [Overall tab's method](overall.md#method), sending `SentientSystemsCore_StateVictoriesDomination.lua` before `SentientSystemsCore_StateVictories.lua` without its `SentientSystems_Include` lines.
2. Compare each row of the Domination tab with the state's keys.

## Results

- **The Domination tab on turn 403.** The player held 2 captured capitals, `capturedCapitals` of 5 and 8, which the tab showed as two icons, and every player with a capital had its original capital marker.
- **The metrics on turn 114, with 12 major players.** Player 3 held player 4's original capital, so player 3 had 1 of 11 captured and a progress of 0.167, 2 of 12. Player 4 had lost its own and had 0, and every other player held its own and had 0.083, 1 of 12.

Date checked: game files and a running game on Windows on 2026-10-30, and the metrics on 2026-11-28.
