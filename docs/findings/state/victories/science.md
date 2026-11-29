# Science victory

Status: open. The Science tab's stages and tasks match the tab's tooltips with one stage done, in a game with Gathering Storm on turn 403. The light years bar has not been compared.

The calls the science part of the victories section and the science metrics use, as the Science tab of World Rankings shows them. The Overall tab is in [overall.md](overall.md).

## Questions

1. Does the light years bar match the Science tab? The state read 4 of 150 at 4 per turn once the expedition was launched, and the tab was not open at the time.
2. Does the game's progress change only when it processes the turn, as the score does? It read 0 at the end of turn 114 and 0.25 on turn 115, with 2 of 4 stages done both times.

## What we know now

- **Stages.** `PopulateScienceInstance`, in `WorldRankings.lua` lines 1430 to 1510 and `WorldRankings_Expansion2.lua` lines 437 to 532, adds each of the player's cities' build queue values for the stage's projects.

  The base game has three stages, Earth satellite, Moon landing, and Mars colony, which has three projects: `PROJECT_LAUNCH_MARS_REACTOR`, `PROJECT_LAUNCH_MARS_HABITATION`, and `PROJECT_LAUNCH_MARS_HYDROPONICS`.

  Gathering Storm has four, each of one project: `PROJECT_LAUNCH_EARTH_SATELLITE`, `PROJECT_LAUNCH_MOON_LANDING`, `PROJECT_LAUNCH_MARS_BASE`, and `PROJECT_LAUNCH_EXOPLANET_EXPEDITION`.
- **Progress.** A project counts as its cost when `GetNumProjectsAdvanced` is above 0, and as `GetProjectProgress` otherwise. A bar fills with the progress over the total cost.

  The first two stages count only a city that has some progress, and the others count every city. A stage is marked when the total isn't 0 and the progress equals it, as the checkbox shows.
- **Tasks.** `GetTooltipForScienceProject` lists, for the first stage, a finished Spaceport (`DISTRICT_SPACEPORT`), and for each project, the tech in the row's `PrereqTech`, checked with `HasTech`, and the project. A project is checked from the last city's value, as the screen's loop leaves it.
- **Light years.** With Gathering Storm, a fifth stage lights up once the fourth is done. Its bar is `GetScienceVictoryPoints` over `GetScienceVictoryPointsTotalNeeded`, and its tooltip has `GetScienceVictoryPointsPerTurn`.

  The screen reads the total from the local player and clamps the light years to it, and the state does the same. The metrics give each player their own total, which was 25 on the turn 114 save.

## Method

1. Do step 1 of the [Overall tab's method](overall.md#method), sending `SentientSystemsCore_StateVictoriesScience.lua` first, then `print(SentientSystems_EncodeJson(SentientSystems_GetVictoryState(Players[Game.GetLocalPlayer()]).science[1].stages))`, and compare each bar and tooltip.

   To start a stage with the tuner, send `Players[0]:GetTechs():SetTech(GameInfo.Technologies["TECH_ROCKETRY"].Index, true)` to `GameCore_Tuner`, and end the turn for the UI state to see it. `Players[0]:GetStats():ChangeScienceVictoryPoints(n)` in `GameCore_Tuner` changes the light years.

## Results

- **The Science tab with all techs researched and the first stage done, on turn 403.** Stage 1 had the Spaceport, Rocketry, and the Earth satellite launch checked, and stages 2 to 4 had their tech checked and their launch open, as the tooltips showed.

  A launch is called Mars colony on the tab, and `PROJECT_LAUNCH_MARS_BASE` in the state.
- **The metrics on turn 114 and 115.** The agent had 2 of 4 stages done, 0 of 25 light years, and a progress of 0 and then 0.25.

Date checked: game files and a running game on Windows on 2026-10-30, and the metrics on 2026-11-28.
