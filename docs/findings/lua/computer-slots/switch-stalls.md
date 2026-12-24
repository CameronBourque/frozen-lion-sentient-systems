# Stalls after a switch late in a game

Status: open. In a running game on Windows, the game stalled for 9 to 21 minutes at a switch of the human player late in a game, and paused 3 to 6 s at the other switches. With no switch, the same turns ran with no pause. The stall isn't in the UI Lua that the timing lines measure.

Four later runs of the same turns, with the turns ended by a script, had no stall.

Why the game stalls when the hold-back handler moves the human player late in a game. This is question 3 of [hold-back.md](hold-back.md#questions). Part of [computer slots](README.md).

The native AI was held back the way [hold-back.md](hold-back.md#what-we-know-now) describes, and a person played the held-back player, as in [second-person.md](second-person.md).

## Questions

1. Were these stalls the loop that [stall-cause.md](stall-cause.md) found in a later freeze? That one was in the notification panel.
2. Why do some switches stall for minutes, when the others pause for seconds with the same visibility events?
3. Does a natural disaster popup at a switch cause the stall? One stall came right after such a popup. None opened in the four scripted runs, because no disaster with a popup struck near a city of player 0.

## What we know now

- **A late switch pauses the game for seconds.** On turns 96 to 108 of a game with 12 civs, each switch paused the game for 3 to 6 s. With no switch, no status request took more than 0.5 s. Confirmed, 2026-12-21.
- **Some late switches stall for minutes.** They stalled on turn 109 in one game and on turn 99 in another. Each stall ended on its own. Confirmed, 2026-12-21.
- **Scripted turns didn't stall.** Four runs of turns 96 to 110, with 28 switches each, had no stall and no status request that timed out. One used the plain switch, and three used the [switch that keeps the view](kept-view.md#what-we-know-now). Confirmed, 2026-12-22.
- **Keeping the view costs about 2.5 s more each round.** The two pauses of a round took 8.3 s in total with the plain switch, and 10.8 s with the switch that keeps the view. Almost all of the difference is at the switch to the held-back player. Confirmed, 2026-12-22.
- **More visibility events alone don't cause the stall.** The switch that keeps the view brought about 5,750 plot events at each switch to player 1, where the plain switch brought about 1,630, and it didn't stall. Confirmed, 2026-12-22.
- **Each switch floods the UI with visibility events.** A switch to player 0 brought about 4,865 plot and 455 unit visibility events, the same at each switch. Confirmed, 2026-12-21.
- **The `UnitFlagManager.lua` error isn't the cause.** It fired with no switch too. It's a bug in the base game, for a tile with more than three units. Confirmed, 2026-12-21.
- **The pause has a cause.** It's the city banner script of the Barbarian Clans mode, as [switch-pause.md](switch-pause.md) says. Whether that also causes the stalls isn't known.
- **What's left to try.** Switch a moment after the turn start, once the game has finished starting the turn. The native AI must not move the held-back player's units in that gap. Not tested.

## Method

Load the turn 96 save of the [hold-back](hold-back.md#results) third and fourth games, with player 0, Ambiorix, as the human player and player 1, Poundmaker, held back. Its file is `test 4o`.

Add the handler in [second-person.md](second-person.md#method), and send `SentientSystems_GetGame` to `SentientSystemsCore_UI` every 2 s. A request that takes more than a second marks a pause, and a request that times out after 10 s marks a stall.

For a scripted run, end each turn from the probe with `UI.RequestAction(ActionTypes.ACTION_ENDTURN, { REASON = "UserForced" })`, 4 s after the player's turn starts. With each status request, close every open diplomacy session of the local player. Stop at turn 110.

In the UI states, print `UI.GetElapsedTime()` at each turn and switch event, and count the visibility events between two prints. `Lua.log` is written while the game runs.

## Results

The first game loaded the turn 96 save of the [hold-back](hold-back.md#results) third and fourth games, after a restart of the game, with no session open and no deal waiting. The handler held back player 1, Poundmaker, and a person played both players' turns by hand. The closing was off.

Handlers on `Events.LocalPlayerChanged` refreshed the leader screen and the Government screen. A probe sent `SentientSystems_GetGame` to `SentientSystemsCore_UI` every 2 s. `Lua.log` was written while the game ran.

| Turns | Result |
| --- | --- |
| 96 to 108 | One `UnitFlagManager.lua` error at each switch, 36 in all. On each turn, two status requests took 3 to 6 s, one at each switch, and the game paused for those seconds. The pauses didn't grow from turn to turn |
| 109 | After player 0's turn start, a natural disaster popup locked and unlocked. `Lua.log` then printed the `UnitFlagManager.lua` error and `AGENT_TURN 0 109`, and nothing more. Each status request timed out after 10 s, for about 9 minutes |

The game came back for a moment, long enough to close the disaster popup and give player 0 the human player, and then froze again.

`Lua.log` showed 26 status requests run in one burst during that moment. Each had timed out at the probe, so the game had held them while it was frozen. The game was stalled, not dead.

The game answered again about 9 minutes after the stall began, and status requests took 60 to 80 ms on player 0's turn 109.

When player 0 ended turn 109, the game stalled again before player 1's turn start. `Lua.log` held no handler line for player 1, so the stall began before the switch to player 1 ran.

The handler gave player 1 the human player about 2 minutes into that stall. For about 19 minutes after it, `Lua.log` held nothing from the UI: no `UnitFlagManager.lua` error, no `AGENT_TURN 1 109`, and no answered status request.

The second stall lasted about 21 minutes. Then the error and `AGENT_TURN 1 109` printed, and status requests took 50 to 60 ms.

The game came back for a moment in both stalls. Each time, the side panel showed the trade route screen, before player 1's turn had fully started. Only official content and the core mod were enabled.

In the early game of [second-person.md](second-person.md#results), no status request took more than 0.5 s, at a switch or between them.

While the disaster popup showed, the status request read player 1 as the local player and the turn as 108, though the handler had already given player 0 the human player on turn 109.

The error comes from `UpdateIconStack` in `UnitFlagManager.lua`, which has flag offsets for three units on a tile. Line 1364 reads a fourth offset for a tile with a bigger formation, which doesn't exist.

`OnLocalPlayerChanged` hides every flag, so each switch updates every flag, and the error fired at each switch.

The second game loaded the same save after a restart, with no handler, so the native AI played player 1. The closing was on, and the same probe sent its status request every 2 s. Player 0 ended each turn from 96 to 110 with few moves.

- No status request took more than 0.5 s on any turn, 109 included, and none timed out.
- The natural disaster popup showed on turn 102, not 109.
- The `UnitFlagManager.lua` error fired 14 times with no switch: once at the load, five times on turn 100, and the rest on other turns. So a switch isn't its only trigger.

The third game loaded the same save again, with the same handlers, the closing off, and the same probe.

Timing lines in `SentientSystemsCore_UI` and `TradeRouteChooser` printed `UI.GetElapsedTime()` at each turn and switch event. They counted the `Events.PlotVisibilityChanged` and `Events.UnitVisibilityChanged` that came between two lines.

- **Each switch floods the UI.** Between `LocalPlayerChanged` and `PlayerTurnActivated`, a switch to player 0 brought 4,865 plot and about 455 unit visibility events, and a switch to player 1 about 1,590 and 300. The counts stayed the same from switch to switch.
- **The Lua runs in one frame.** At each switch, `TurnBegin`, `LocalPlayerChanged`, the `UnitFlagManager.lua` error, and `PlayerTurnActivated` printed with the same `UI.GetElapsedTime()`. Status requests still took 3 to 5 s around each switch on turns 96 to 98.
- **The trade route screen took no measurable time.** Its `CheckNeedsToOpen` ran 167 times, each in under 0.01 s. `Open` and `Refresh` didn't run.
- **It stalled on turn 99.** At player 0's turn start, after the same flood and the same lines as before, `Lua.log` stopped, and each status request timed out. No Lua line came from the UI during the stall, so the stall is outside the Lua that these lines time.

  Status requests timed out for about 21 minutes, and then took 50 to 60 ms. No timing line printed after the stall, until the next turn event.

The next four games each loaded the same save and ran by script to player 0's turn 110. The pauses are the longest status request around each switch, over 14 switches each way.

| Run | Switch | Popups | Pause at the switch to player 1 | Pause at the switch to player 0 | Stalls |
| --- | --- | --- | --- | --- | --- |
| 1 | Keeps the view | Closed by the core mod | 5.8 s, from 5.5 to 6.3 | 5.2 s, from 4.1 to 5.9 | None |
| 2 | Plain | Closed by the core mod | 3.4 s, from 3.2 to 3.7 | 4.9 s, from 3.8 to 5.7 | None |
| 3 | Keeps the view | Closed by a person | 5.7 s, from 5.4 to 6.0 | 5.0 s, from 4.3 to 5.9 | None |
| 4 | Keeps the view | Closed by a person | 5.8 s, from 5.4 to 6.1 | 4.8 s, from 3.8 to 5.9 | None |

- **What differed from the games that stalled.** The script ended the turns and closed the diplomacy sessions, and nobody moved units. In runs 1, 3, and 4, `Game.GetLocalPlayer()` was replaced to return 0 in the panels' states, so player 1's popups didn't open.
- **The popups that opened.** In runs 3 and 4, player 0 got a completed tech and a historic moment on turn 99, and a completed tech on turns 102 and 107.
- **The disasters.** In run 4, `NaturalDisasterPopup` was offered 16 disasters and opened for none. The 3 near a city of player 0 were forest fires, which have no popup. The rest were 15 or more tiles from its cities.

Date checked: running game on Windows on 2026-12-21 and 2026-12-22, and the game files on 2026-12-21.
