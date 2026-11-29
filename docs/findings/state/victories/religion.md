# Religious victory

Status: confirmed. The Religion tab's details are in the state and read on a save at turn 403, where the numbers match the screenshots. The game's progress follows the civs converted, on a save at turn 114.

The calls the religion part of the victories section and the religion metrics use, as the Religion tab of World Rankings shows them. The Overall tab is in [overall.md](overall.md).

## Questions

None open.

## What we know now

- **Religions.** `GatherReligionData`, lines 2011 to 2082, takes `GetReligionTypeCreated` of each player, which is -1 when they founded none, and the tab lists only those with a religion.

  The civs converted are those whose `GetReligionInMajorityOfCities` is that religion, and the tab shows them as icons out of the number of living major players.
- **Progress.** `Game.GetVictoryProgressForTeam` is the other civs converted over the other major players, so the founder's own civ doesn't count.
- **Unmet civs.** A converted civ that hasn't been met shows as a question mark. The state counts it in `civsConverted` and leaves it out of `convertedCivs`. The turn 403 save had none.

## Method

1. Do step 1 of the [Overall tab's method](overall.md#method), sending `SentientSystemsCore_StateVictoriesReligion.lua` before `SentientSystemsCore_StateVictories.lua` without its `SentientSystems_Include` lines.
2. Compare each row of the Religion tab with the state's keys.

## Results

- **The Religion tab on turn 403.** The player's Buddhism had converted 4 of 18 civs, the player and civs 7, 9, and 12, which the tab showed as 4 icons.
- **The metrics on turn 114, with 12 major players.** A religion with 3 civs converted, the founder included, had a progress of 0.182, 2 of 11, one with 2 had 0.091, and one with only the founder had 0.

Date checked: game files and a running game on Windows on 2026-10-30, and the metrics on 2026-11-28.
