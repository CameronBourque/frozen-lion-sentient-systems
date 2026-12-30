# Your panels during an agent's turn

Status: open. With two functions replaced in each UI state, the top panel, the tech tree, and the popups stay player 0's during a held-back player's turn, in a running game on Windows. A city banner stretches across the map late in a game.

Whether the whole screen can stay yours while an agent plays. Part of [computer slots](README.md).

Each test ran with the switch in [kept-view.md](kept-view.md#method), which keeps the fog of war and the minimap with player 0 and leaves the panels with the human player.

## Questions

1. Does the city banner still stretch if `CityBannerManager.lua` skips its rebuild at a switch? The rebuild also causes the [pause at each switch](switch-pause.md) with the Barbarian Clans mode on.
2. Which of the two changes stretches the banner, the switch that keeps the view or the replaced functions? Every run had both or neither.
3. Does a click on the turn button do nothing on a held-back player's turn, with End Turn blocked? The block was tested with the key's handler only.
4. Whose notifications does the notification panel show on a held-back player's turn, and what do its arrows select?
5. Does a leader screen that an AI opens with a held-back player stay closed? One probably opened late in a game.
6. Do the civic, boost, historic moment, and World Congress popups of a held-back player stay closed, and does player 0's own popup open during that player's turn?
7. How can the states that refuse the override get it?

## What we know now

- **Each UI state has its own `Game` table, and Lua can write to it.** Replacing `Game.GetLocalPlayer` and `Game.GetLocalObserver` in one state changes what that state reads and no other. Confirmed, 2026-12-22.
- **The override keeps the panels with player 0.** With both functions returning 0, the top panel, the leader portrait, and the tech tree were player 0's on the held-back player's turn. Confirmed, 2026-12-22.
- **It must leave the notification panel out.** With that panel included, late games [crashed or froze](stall-cause.md#which-fix-it-comes-with). Without it, 30 late rounds passed. Confirmed, 2026-12-30.
- **The notifications are then the agents' for about 5 s a round.** The top panel, the world tracker, and the turn button stayed player 0's in the rounds measured. Confirmed, 2026-12-30.
- **A mod can put it in a panel by itself.** A script that replaces the panel's sets both functions, then includes the game's. In a small hosted game, the top panel, the leaders' scores, the world tracker, and the turn button loaded that way with no error. Confirmed, 2026-12-30.
- **No banner stretched in those rounds.** The agent players mod's [skipped color calls](../../../design/agents/cover-and-spectator.md#the-pause-at-a-switch) were in place. Confirmed, 2026-12-30.
- **It takes about 5 s for the whole UI.** The probe replaced the functions in 110 or 111 states, one after another, through the tuner. A reload removes them. Confirmed, 2026-12-22.
- **Some states refused it.** The tuner client's check of the state's name failed for these:
  - `ChatPanel`, `WorldCrisisTracker`, `MapPinListPanel`, `MapSearchPanel`, and `CivilopediaScreen`.
  - `CityPanelCulture`, `CityPanelPower`, `InGameTopOptionsMenu`, and `GovernorDetailsPanel`.
  - `SaveGameMenu`, which the state list holds twice.
- **The core mod's state must keep the real functions.** Left alone, `SentientSystemsCore_UI` still got the held-back player's notifications and leader statements. Confirmed, 2026-12-22.
- **The held-back player's popups stay closed.** Its completed tech, its built wonder, and a leader screen it opened showed on screen without the override, and didn't with it. Player 0's own completed tech still showed. Confirmed, 2026-12-22.
- **The turn button ends the held-back player's turn.** With the override alone, a click on it by player 0 ended that turn. Confirmed, 2026-12-22.
- **The button's request can be blocked in the panel alone.** `UI` is read-only, but the `ActionPanel` state can point its global `UI` at a wrapper.

  With the wrapper, the End Turn key's handler did nothing on the held-back player's turn. The same request from `SentientSystemsCore_UI` ended it. Player 0's own turn ended as usual. Confirmed, 2026-12-22.
- **A new city's banner stretches across the map.** Its `CityDetailsStatus` stack held two `Banner_Base` controls of district banners, which take their parent's size, so each redraw doubled its width.

  It came back in each of three runs from the same save, and not in the run with the plain switch and no override. Confirmed, 2026-12-22.
- **The game rebuilds every city banner at each switch.** `OnLocalPlayerChanged` in `DLC/Expansion2/UI/CityBanners/CityBannerManager.lua` destroys and adds each one. Confirmed in files, 2026-12-22.
- **The notification panel's unit arrows fail.** A click on the next or previous unit arrow during the held-back player's turn gave an error at `NotificationPanel.lua:1256` or `NotificationPanel.lua:1272`, where the panel has no entry for the notification. Confirmed, 2026-12-22.

## Method

Add the handler in [kept-view.md](kept-view.md#method). Then run this in each UI state except those of the core mod and `NotificationPanel`:

```lua
Game.SSRealGetLocalPlayer = Game.GetLocalPlayer
Game.SSRealGetLocalObserver = Game.GetLocalObserver
Game.GetLocalPlayer = function() return 0 end
Game.GetLocalObserver = function() return 0 end
```

To block End Turn on a held-back player's turn, run this in `ActionPanel`:

```lua
local real = UI
UI = setmetatable({ RequestAction = function(action, ...)
	local isEndTurn = action == ActionTypes.ACTION_ENDTURN or action == ActionTypes.ACTION_UNREADYTURN
	if isEndTurn and Game.SSRealGetLocalPlayer() ~= 0 then return end
	return real.RequestAction(action, ...)
end }, { __index = real })
```

- **Popups.** Let a tech complete on its own, because `SetTech` raises no popup. Repeat each popup without the override, to show that it opens.
- **The banner.** Load the turn 96 save in [switch-stalls.md](switch-stalls.md#method), and run it by script to turn 110. At each status request, list the banner controls wider than the screen.

## Results

The popups were tested early in the game that [kept-view.md](kept-view.md#results) describes. The held-back player was player 1.

| Popup on player 1's turn | Without the override | With the override |
| --- | --- | --- |
| Completed tech | Opened | Stayed closed |
| Wonder built | Opened | Stayed closed |
| Leader screen that player 1 opened | Opened | Stayed closed |

An open diplomacy session held player 1's end turn until it was closed, with its screen hidden.

The banner was watched in the scripted runs in [switch-stalls.md](switch-stalls.md#results). The city was Gordian, which Persia founded as turn 97 began.

| Runs | Switch | Override | Banner |
| --- | --- | --- | --- |
| 1 | Keeps the view | Yes | 1,432,610,688 wide on turn 110. Its width wasn't logged before that |
| 3 and 4 | Keeps the view | Yes | Stretched from turn 97, and 1,432,610,688 wide on turn 110 |
| 2 | Plain | No | Normal |

Other labels on that banner were wrong too: its defense number read "WONDER COMPLETED", and its city name read "4".

In run 3, `DiplomacyActionView` raised an error at `DiplomacyStatementSupport.lua:14` near turn 105, while it showed a leader. The script closed the session, which was player 1's.

Date checked: running game on Windows on 2026-12-22 and 2026-12-30, and the game files on 2026-12-22.
