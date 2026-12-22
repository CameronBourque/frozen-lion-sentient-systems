# Your screen with agents in human seats

Status: open. During the round, an agent's completed tech, wonder, and natural wonder opened no popup, added no notification of the agent's, and moved no camera on player 0's screen. The switch that ends the agents' turns is untested.

What you see of an agent in a human seat while you're the local player. How the game is hosted and how the agents' turns end is in [human-seats.md](human-seats.md).

## Questions

1. Why did a wonder that player 1 completed force one of player 0's jet fighters to another base? It happened in both runs.

What the switch changes on your screen is question 3 in [human-seats.md](human-seats.md#questions).

## What we know now

Players 0, 1, and 2 were human, and player 0 was the local player for the whole test. Confirmed on Windows, 2026-12-22, except where a bullet says otherwise.

- **An agent's events stay off your screen.** Player 1 completed a tech, completed a world wonder, and found a natural wonder. No popup opened, the camera's target and the selected unit stayed the same, and no notification of player 1's joined player 0's.
- **The notifications go to the agent.** `Events.NotificationAdded` fired in `SentientSystemsCore_UI` with player 1's ID. `NotificationPanel.lua` shows a notification only when its player is `Game.GetLocalPlayer()`. The panel's check is from game files, 2026-12-22.
- **A leader screen of the agent's stays closed.** Player 1's scout met player 9, which opened a diplomacy session between them. `DiplomacyActionView` stayed hidden.
- **An agent's notification opens nothing.** `Activate(true)`, which a click calls, opened no popup for player 1's tech, historic moment, or wonder. For player 0, it opened the tech completed popup and the historic moment popup.
- **`Events.NaturalWonderRevealed` fired for player 0 only.** Player 1's find brought the notification without that event.
- **Your own popups wait for a click.** In this game, player 0's completed tech and historic moments showed as notifications, and no popup opened by itself.
- **The two wonder popups never open.** `WonderBuiltPopup.lua` and `NaturalWonderPopup.lua` add no handlers when `GameConfiguration.IsAnyMultiplayer()` is true, for any player. Confirmed in files.
- **The core mod closes your popups too.** It takes every human player for an agent player, so it closes popups and turns off the tech and civic popups for player 0. With that on, player 0's tech notification opened nothing.
- **One notification of yours came with an agent's wonder.** As player 1's Hagia Sophia completed at (43,19), player 0 got `NOTIFICATION_AIRCRAFT_FORCED_REBASE` for a jet fighter at (41,23), a tile that player 1 owns.

## Method

1. Load a save with agents in human seats, as [human-seat-saves.md](human-seat-saves.md#method) says.
2. In `SentientSystemsCore_UI`, turn off the core mod's popup closing, or no popup shows for any player:

	```lua
	SentientSystems_ClosePopups = function() end
	LuaEvents.TutorialUIRoot_EnableTechAndCivicPopups()
	```

3. Log `Events.NotificationAdded`, `ResearchCompleted`, `WonderCompleted`, and `NaturalWonderRevealed`. After each step below, read whether each popup's context is hidden, `UI.GetMapLookAtWorldTarget()`, and `UI.GetHeadSelectedUnit()`, and take screenshots.
4. **Tech.** In `GameCore_Tuner`, complete player 1's current research:

	```lua
	local techs = Players[1]:GetTechs()
	local tech = techs:GetResearchingTech()
	techs:ChangeCurrentResearchProgress(techs:GetResearchCost(tech) - techs:GetResearchProgress())
	```

5. **Natural wonder.** In `GameCore_Tuner`, call `UnitManager.InitUnit(1, "UNIT_SCOUT", x, y)` within 2 tiles of a natural wonder that player 1 hasn't revealed. Use an unowned tile, because a unit placed inside another civ's borders landed at (-9999,-9999).
6. **Wonder.** Close any open session of player 1's. Set a world wonder with `SentientSystems_SetProduction`, then call `FinishProgress()` on the city's build queue in `GameCore_Tuner`.
7. Repeat steps 4 to 6 for player 0.
8. Call `NotificationManager.Find(player, id):Activate(true)` for the notifications of each player.

## Results

On turn 96 of a game with 12 civs, with the core mod's popup closing turned off:

| Event | Player | Popup | New on player 0's notification panel |
| --- | --- | --- | --- |
| Computers completed | 1 | None | Nothing |
| Gobustan found, and player 9 met | 1 | None | Nothing |
| Hagia Sophia completed | 1 | None | The forced rebase of player 0's jet fighter |
| The Wheel completed | 0 | None until its notification was activated | The tech |
| Gobustan found | 0 | None | The natural wonder and the historic moment |
| Eiffel Tower completed | 0 | None until its historic moment was activated | The wonder and the historic moment |

An earlier run of the same events, with the core mod's popup closing on, had the same results before any notification was activated.

Date checked: running game on Windows, and the game files, on 2026-12-22.
