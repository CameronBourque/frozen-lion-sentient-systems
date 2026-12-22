# A second person in single player

Status: open. The view follows the human player at each switch, apart from two screens that a handler fixes, in a running game on Windows. Late in a game, some switches stall the game for minutes, as [switch-stalls.md](switch-stalls.md) shows.

Whether a second person can play a held-back player in a single-player game, and whether the view follows the human player to that person at each switch. Part of [computer slots](README.md).

The native AI was held back the way [hold-back.md](hold-back.md#what-we-know-now) describes. The game doesn't care whether a person or an agent plays a held-back turn.

## Questions

1. At each switch, does the fog of war show only the new human player's view?
2. Do the unit flags and the city banners show only that player's units and cities?
3. Do the notifications and the top panel show only that player's?
4. Do the screens on the launch bar, such as the tech tree and the civics tree, open for that player?
5. Does a popup of one player, such as a completed tech, open on the other player's turn?

## What we know now

- **The view follows the human player.** At each switch, the fog of war, the unit flags and city banners, the top panel, the notifications, the diplomacy ribbon, and the launch bar showed only the new human player's view. Confirmed on turns 1 to 20, 2026-12-21.
- **Each popup opens on its own player's turn.** A completed tech opened its popup on the turn of the player who researched it. Confirmed, 2026-12-21.
- **Two screens keep the old player.** The Government screen keeps its player, and the leader screen keeps its buttons off, because `LocalPlayerTurnBegin` doesn't fire at a switch. A handler on `Events.LocalPlayerChanged` in each screen's state fixes both. Confirmed, 2026-12-21.
- **Some notifications never come.** A player held by the native AI when something happens, such as finding a new continent, never gets its notification. Confirmed once, 2026-12-21.
- **A deal between the two people never reaches a person.** Each gift, sent outside the receiver's turn, was accepted at once by the receiver's native AI. Confirmed, two gifts, 2026-12-21.

## Method

Start a single-player game with player 0 as the human player and two or three other civs, with no agent running. Player 1 isn't Poundmaker, since each freeze in [hold-back.md](hold-back.md#results) held back Poundmaker.

In `GameCore_Tuner`, add a `GameEvents.PlayerTurnStarted` handler that calls `PlayerManager.SetLocalPlayerAndObserver` for player 0 and player 1, and logs each turn start with the local player before and after.

In `SentientSystemsCore_UI`, replace `SentientSystems_ClosePopups` with an empty function. The core mod counts every human player as an agent player and closes the popups and leader screens of each.

A person plays both players' turns by hand. At each turn start of player 0 and player 1, the person checks the views in the questions and takes a screenshot.

The tuner reads `Game.GetLocalPlayer()`, each player's `IsHuman()` and `IsTurnActive()`, and the switch log. `Lua.log` gives each `UnitFlagManager.lua` error.

Each player researches a cheap tech, so that a tech completes on that player's turn.

## Results

The first game had player 0 as the human player, Gitarja, and three civs: player 1, Alexander, player 2, Theodora, and player 3, Chandragupta. It had no city-states. The handler held back player 1. Player 0 and player 1 were on separate continents and hadn't met.

| Turn start | Fog of war | Flags and banners | Top panel and research | Notifications | Launch bar |
| --- | --- | --- | --- | --- | --- |
| Player 1, turn 1 | Player 1's own continent | Player 1's settler and warrior | 0 science and 5 gold, no city. Choose Research | Unit Needs Orders. No New Continent Discovered, which player 0 got | 6 buttons |
| Player 0, turn 2 | Player 0's own continent | Majapahit | 10 gold, Pottery in 4 turns | Unit Needs Orders | 7 buttons |

After player 1 founded Pella, its top panel showed its own +2.5 science and Pella's City Near Floodable River moment.

On turn 2, `NotificationManager.GetList` held one notification for player 1, City Near Floodable River. The game never added New Continent Discovered for player 1.

Each player researched Pottery. Player 0's completed on turn 6, and its popup opened on player 0's turn. Player 1's completed a turn later, and its popup opened on player 1's turn. Neither popup opened on the other player's turn.

On player 1's turn 6, the tuner added a warrior for player 1 at (54,18), next to Majapahit, with `UnitManager.InitUnit`. The first meeting screen opened only after the warrior was fortified, and the game went on after it closed.

| Turn start | Fog of war | Flags and banners | Top panel | Diplomacy ribbon | Launch bar |
| --- | --- | --- | --- | --- | --- |
| Player 1, turn 6 | Player 1's continent, and the tiles around its warrior | Majapahit as a foreign city, and player 1's warrior | 30 gold, Animal Husbandry | Both leaders | 6 buttons |
| Player 0, turn 7 | Player 0's explored land | Majapahit, and player 1's warrior as a foreign unit | 61 gold, Mining, Choose Pantheon | Both leaders | 7 buttons |

On player 0's turn 8, after Code of Laws, the Government screen's policy list was empty. The game held four unlocked policies for player 0, Discipline, Survey, God King, and Urban Planning, in `GameCore_Tuner` and in `SentientSystemsCore_UI`.

- In the `GovernmentScreen` state, `m_kUnlockedPolicies` held none of them.
- The screen keeps its own player in `m_ePlayer`. It sets it to the local player and refreshes only on `Events.LocalPlayerTurnBegin` and `Events.PhaseBegin`, from `Base/Assets/UI/Screens/GovernmentScreen.lua`.
- `LocalPlayerTurnBegin` doesn't fire at a switch, as [turns.md](turns.md#what-we-know-now) shows. So the screen still read player 1, which had no policies.
- Calling the screen's own `OnPhaseBegin()` in the `GovernmentScreen` state filled `m_kUnlockedPolicies` with the four policies. Reopened, the screen showed their cards.

Of the base game and expansion UI files, about 30 refresh their player on `Events.LocalPlayerChanged`.

Among them are `UnitFlagManager.lua`, `CityBannerManager.lua`, `TopPanel.lua`, `LaunchBar.lua`, `NotificationPanel.lua`, `DiplomacyRibbon.lua`, `TechTree.lua`, and `CivicsTree.lua`.

`ReligionScreen.lua`, `GreatWorksOverview.lua`, `GreatWorkShowcase.lua`, `CityPanelOverview.lua`, and `ClimateScreen.lua` read the local player each time they open or refresh.

`GovernmentScreen.lua` is the only screen found that keeps a player between opens without `LocalPlayerChanged`. From the game files, 2026-12-21.

On turns 15 and 16, each player opened the other's leader screen from the diplomacy ribbon. Each screen opened and closed, and the game went on, but none of its buttons responded.

- `DiplomacyActionView.lua` disables its buttons while `g_bIsLocalPlayerTurn` is false. It sets it to false on `Events.LocalPlayerTurnEnd`, and to true only on `Events.LocalPlayerTurnBegin`.
- `LocalPlayerTurnEnd` fires at each end turn and `LocalPlayerTurnBegin` doesn't fire at a switch, so the flag stays false after the first end turn.
- On player 1's turn 16, `g_bIsLocalPlayerTurn` was false in the `DiplomacyActionView` state.
- Setting `g_bIsLocalPlayerTurn` to true from the tuner turned the buttons back on. Player 1 then opened the deal screen with player 0, and it worked.

Then a handler on `Events.LocalPlayerChanged` in each screen's state ran at each switch. In `DiplomacyActionView`, it set `g_bIsLocalPlayerTurn` to the new local player's `IsTurnActive()`. In `GovernmentScreen`, it called `OnPhaseBegin()`.

Over the next turns, each player's leader screen buttons worked with no other change. The Government screen showed player 0's new policy cards after a civic completed, and player 0's notifications for more trade routes showed on its turn.

The game was saved before the deal tests. On player 0's turn, player 0 offered player 1 a gift of 1 gold through the deal screen. Player 1's native AI accepted it at once, before player 1's turn.

That is what [between-held-back-players.md](../../actions/diplomacy/between-held-back-players.md#what-we-know-now) found for a deal sent before the receiver's turn. The person playing player 1 never saw it.

On player 1's turn 20, after player 0's turn that round, player 1 sent player 0 a gift of 10 gold through the deal screen. The screen went straight back to the leader screen. Player 0's gold went from 165 to 175, and player 1's from 111 to 101, so player 0's native AI accepted it at once.

Before and after each gift, `DiplomacyManager.FindOpenSessionID` found no session between the two players, and `SentientSystems_GetProposedDeal` found no deal. No deal waited for a person, so the open session that came before the crash in the [hold-back fourth game](hold-back.md#results) never formed.

The switch log showed player 1's turn start on turn 1 moving the human player from 0 to 1. Players 2, 3, and the two free cities started with player 1 still the human player, and player 0's turn 2 start moved it back.

The late-game runs of the same handler, and the stalls in them, are in [switch-stalls.md](switch-stalls.md).

Date checked: running game on Windows on 2026-12-21, and the game files on 2026-12-21.
