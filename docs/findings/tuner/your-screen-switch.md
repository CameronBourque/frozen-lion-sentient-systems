# Your screen while agents end their turns

Status: open. With the plain switch, the whole screen becomes each agent's while its turn ends: 12 s in total for two agents late in a game, and 0.3 s early in one.

Four fixes together kept it player 0's in seven rounds, and when an agent sent a deal, a war, or a peace during player 0's turn.

What player 0's screen shows between the end of its turn and its next turn, and what stays wrong after it. What shows during the round is in [your-screen.md](your-screen.md), and the switch is in [human-seats.md](human-seats.md#method).

## Questions

1. Which call moves the camera to the new local player's capital? No `OnLocalPlayerChanged` handler that was read does.
2. Why did player 0's turn begin again right after its first end turn on turns 97 and 98 of the late game? The second end turn went through each time.

## What we know now

Players 0, 1, and 2 were human, and the [chain](human-seats.md#method) ended the turns of players 1 and 2 after player 0's. Confirmed on Windows from recordings of the game window, 2026-12-22.

### The plain switch

- **Everything on screen becomes the agent's.** The fog of war, unit flags, city banners, top panel, world tracker, minimap, notifications, and turn button were player 1's, then player 2's. The camera moved to each one's capital.
- **The picture changes after the pause.** Late in the game, each new view appeared about 5 s after `Events.LocalPlayerChanged`, and stayed up through the next switch's pause. Player 0's own view also came back about 5 s after the last switch.
- **It shows early in a game too.** On turn 2, each agent's city and land was on screen for about 0.12 s.
- **The world tracker lags.** After the switch back, it held player 2's research and civic until player 0's next turn began, about 29 s later.
- **The camera ends at your capital.** It doesn't go back to where it was.
- **The rest is right on your next turn.** The fog, top panel, world tracker, and city banners were player 0's. So were the policies on the Government screen, opened then for the first time in that game.
- **The turn end clears the selected unit, not the switch.** `Events.UnitSelectionChanged` cleared it at `LocalPlayerTurnEnd`, about 0.5 s before the first switch.

### The fixes

Each fix was added to the ones before it:

- **The view call keeps the fog of war and the minimap.** The [second call](../lua/computer-slots/kept-view.md#what-we-know-now) kept them with player 0. The camera still moved to each agent's capital, and the panels still changed.
- **The override isn't safe in the notification panel.** Every late game with it there [crashed or froze](../lua/computer-slots/stall-cause.md#which-fix-it-comes-with).
- **The override keeps the panels.** With the [override](../lua/computer-slots/own-panels.md#method), the top panel, world tracker, and notifications stayed player 0's. The camera still moved.
- **An instant camera move holds the view.** `UI.LookAtPosition(x, y, true)` on each `Events.LocalPlayerChanged` kept the camera still in every round, early and late. Once per switch was enough.
- **The agent players mod holds the camera by itself.** In three rounds of a new hosted game, the position and the zoom were the same after each of the nine switches, and no recorded frame showed another place.

  In one of them, the camera moved after your end turn, while the agents still played. It stayed at the new place. Confirmed, 2026-12-30.
- **All of the mod's fixes together hold late in a game.** In 15 hosted rounds from turn 97, no recorded frame showed another place, and the fog of war and the [mod's four panels](../../design/agents/cover-and-spectator.md#your-panels) stayed player 0's.

  The recording had 5 frames a second, so a shorter jump could be missed. Confirmed, 2026-12-30.
- **Without `true`, the camera still jumps.** It was over each agent's land for about 0.12 s on turn 3, and over player 0's capital for about 0.13 s on turn 99.

  In the handler, `UI.GetMapLookAtWorldTarget()` still returned player 0's position, so the game moves the camera after it.
- **An agent's unit flags show through your fog.** When the camera jumped, a unit flag of player 1's and one of player 2's were on unrevealed land. `PlayersVisibility[0]:IsVisible` was false for each unit's tile.
- **A check in `UnitFlagManager` hides them.** The game sets each agent's flags to visible at its switch. With the check, no flag showed on turn 9, though the camera jumped. Without it, both did on turn 7.
- **Small changes remain.** At a switch, the world tracker and some map icons go missing for one frame late in a game. Your own unit flags are hidden until your next turn early in a game, except with [the agent players mod](local-screen.md#what-we-know-now).
- **The pauses remain.** The fixes keep the picture, but the game still stops for 5 to 8 s at each switch late in a game.
- **No city banner stretched.** The widest control in `CityBannerManager` was 14,175 pixels wide before and after the round on turn 98, and on turn 100.

### A switch during your turn

An agent's deal or peace needs a [switch to it](../actions/diplomacy/between-human-seats.md#what-we-know-now). A war did too in this test, which sent it as a session, but [the player operation needs none](../actions/diplomacy/human-seat-wars.md#war). With all four fixes on:

- **Your view holds.** The camera stayed still for a deal, a war, and a peace. No agent's flag showed early in the game, with the camera over player 2's city for its war and its peace.
- **Your turn goes on.** It stayed active, and your units kept their plots and moves.
- **Your selected unit is deselected.** A musketman selected before the switch wasn't selected after it.
- **It interrupts you late in a game.** The switch back came about 9 s after the switch to the agent, and 0.4 s after it early in a game.
- **You can still answer.** Player 1's deal opened your leader screen with the right offer, and accepting it moved the gold. Accepting player 2's peace ended the war.

## Method

1. Load a save with agents in human seats, as [human-seat-saves.md](human-seat-saves.md#method) says. Turn off the core mod's popup closing, as [your-screen.md](your-screen.md#method) does.
2. Add the chain in [human-seats.md](human-seats.md#method).
3. Select a unit and move the camera away from the capital. Read the camera target and the visible plots.
4. Record the game's window with ffmpeg 9.1, which works while other windows cover it, and end player 0's turn:

	```
	ffmpeg -filter_complex "gfxcapture=hwnd=<window handle>:max_framerate=60:capture_cursor=0,hwdownload,format=bgra,scale=1280:-2" -r 60 -t 9 -c:v libx264 -preset ultrafast -pix_fmt yuv420p out.mp4
	```

5. Read step 3's values again on the next turn, and compare the world tracker and the Government screen with each player's research, civic, and policies.
6. For the view call, share this from `GameCore_Tuner` in place of the plain switch:

	```lua
	ExposedMembers.SSProbeSeat = function(id)
		PlayerManager.SetLocalPlayerAndObserver(id)
		PlayerManager.SetLocalObserverTo(0)
	end
	```

7. For the override, use the one in [own-panels.md](../lua/computer-slots/own-panels.md#method), with the diplomacy views' version from [between-human-seats.md](../actions/diplomacy/between-human-seats.md#method).
8. For the camera, run this in `SentientSystemsCore_UI`:

	```lua
	local x, y
	Events.LocalPlayerTurnEnd.Add(function()
		if Game.GetLocalPlayer() == 0 then x, y = UI.GetMapLookAtWorldTarget() end
	end)
	Events.LocalPlayerChanged.Add(function()
		if x then UI.LookAtPosition(x, y, true) end
	end)
	```

9. For the unit flags, run this in `UnitFlagManager`:

	```lua
	local real = UnitFlag.SetFogState
	UnitFlag.SetFogState = function(self, state)
		local u = self:GetUnit()
		if state == RevealedState.VISIBLE and u and not PlayersVisibility[0]:IsVisible(u:GetX(), u:GetY()) then
			state = RevealedState.HIDDEN
		end
		real(self, state)
	end
	```

10. Turn off the turn timer in the setup. A new game's standard timer ends player 0's turn after 60 s, which runs the chain again.
11. For a deal, a war, or a peace during player 0's turn, save the camera position first and use the one-call switch in [human-seats.md](human-seats.md#method). Act on `Events.LocalPlayerChanged`, then switch back after 10 `Events.GameCoreEventPublishComplete` events.
12. Look at every frame around each change of the picture.

## Results

The time is from the switch to player 1 to the switch back to player 0:

| Turn | Fixes | Time | Agents' land on screen | Panels |
| --- | --- | --- | --- | --- |
| 96 | None | 11.3 s | Yes, with their fog of war | The agents' |
| 97 | View | 16.0 s | Yes, under player 0's fog | The agents' |
| 98 | View and override | 15.7 s | Yes, under player 0's fog | Player 0's |
| 99 | View, override, and camera without `true` | 14.5 s | No | Player 0's |
| 2 | None | 0.29 s | Yes, with their fog of war | The agents' |
| 3 | View, override, and camera without `true` | 0.27 s | Yes, under player 0's fog, with a unit flag of each | Player 0's |
| 3, 6, and 10 to 12 | All four | 0.2 to 0.3 s | No | Player 0's |
| 97 and 98 | All four | 15.1 and 15.2 s | No | Player 0's |

Turns 96 to 99 are from a game with 12 civs, recorded at 30 frames a second. The others are from a new game, recorded at 60. Each save was loaded again before the rounds with all four fixes, so some turns appear twice.

On turn 6, the camera was over player 1's city, under player 0's fog, for the whole round. No flag showed.

The switches during player 0's turn, all with the four fixes and none with an agent's land on screen:

| Turn | Action | Switch to switch back | Result |
| --- | --- | --- | --- |
| 99 | 1 to you, 25 gold | 8.8 s | Pending |
| 99 | 2's war on you | 8.8 s | At war. The recording ended before the switch back |
| 99 | 1's war on you | 9.5 s | Refused by the game, with player 1's deal still pending |
| 2 | 1 to you, 25 gold | 0.4 s | Pending. You accepted it, and the gold moved |
| 2 | 2's war on you | 0.4 s | At war |
| 10 | 2's peace to you | 0.4 s | Pending. You accepted it, and were at peace |

Date checked: running game on Windows on 2026-12-22 and 2026-12-30.
