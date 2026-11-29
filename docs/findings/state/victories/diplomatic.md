# Diplomatic victory

Status: confirmed. The Diplomacy tab's details are in the state and read on a save at turn 403, where the numbers match the screenshots. The game's progress follows the points, on a save at turn 114.

The calls the diplomatic part of the victories section and the diplomatic metrics use, as the Diplomacy tab of World Rankings shows them, with Gathering Storm. The Overall tab is in [overall.md](overall.md).

## Questions

None open.

## What we know now

- **Points.** `ViewDiplomatic` lists the requirement text, `Diplomatic Points: 2/20`, for every player, and sets `GetDiplomaticVictoryPointsTooltip` as the tooltip of each row, which also shows for a player that hasn't been met.

  The state gives `points` and `required` from the requirement and the tooltip's lines as `breakdown`, such as `2 from Congress Participation`.
- **Progress.** `Game.GetVictoryProgressForTeam` is the points over `GlobalParameters.DIPLOMATIC_VICTORY_POINTS_REQUIRED`.

## Method

1. Do step 1 of the [Overall tab's method](overall.md#method).
2. Compare each row of the Diplomacy tab, and each tooltip, with the state's keys.

## Results

- **The Diplomacy tab on turn 403.** Every player had 2 of 20 points, with `1 from Wonders, Techs, and Civics` and `1 from Congress Participation` for the player, and `2 from Congress Participation` for the others, unmet players included.
- **The metrics on turn 114.** The agent had 18 of 20 points and a progress of 0.9.

Date checked: game files and a running game on Windows on 2026-10-30, and the metrics on 2026-11-28.
