# Your screen while agents end their turns

Status: open. With the plain switch, the whole screen becomes each agent's while its turn ends: 12 s in total for two agents on turn 96, and 0.3 s on turn 2. Three fixes together kept it player 0's on turn 99, but on turn 3 the camera still showed an agent's unit flag twice.

What player 0's screen shows between the end of its turn and its next turn, and what stays wrong after it. What shows during the round is in [your-screen.md](your-screen.md), and the switch is in [human-seats.md](human-seats.md#method).

## Questions

1. Why did the camera fix hold on turn 99 and not on turn 3? Each was one round.
2. Which call moves the camera to the new local player's capital? No `OnLocalPlayerChanged` handler that was read does.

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
- **The override keeps the panels.** With the [override](../lua/computer-slots/own-panels.md#method), the top panel, world tracker, and notifications stayed player 0's. The camera still moved.
- **Putting the camera back worked late in a game.** With `UI.LookAtPosition` on each `Events.LocalPlayerChanged`, no recorded frame of turn 99 showed an agent's land. Player 0's capital showed for about 0.13 s at the switch back.
- **It failed early in a game.** On turn 3, the camera was over each agent's land for about 0.12 s. In that handler, `UI.GetMapLookAtWorldTarget()` still returned player 0's position, so the camera moved after it.
- **An agent's unit flags show through your fog.** In those frames, a unit flag of player 1's and one of player 2's were on unrevealed land. `PlayersVisibility[0]:IsVisible` was false for each unit's tile.
- **No city banner stretched.** The widest control in `CityBannerManager` was 14,175 pixels wide before and after the round on turn 98, and on turn 100.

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
		if x then UI.LookAtPosition(x, y) end
	end)
	```

9. Look at every frame around each change of the picture.

## Results

One round each. The time is from the switch to player 1 to the switch back to player 0:

| Turn | Fixes | Time | Agents' land on screen | Panels |
| --- | --- | --- | --- | --- |
| 96 | None | 11.3 s | Yes, with their fog of war | The agents' |
| 97 | View | 16.0 s | Yes, under player 0's fog | The agents' |
| 98 | View and override | 15.7 s | Yes, under player 0's fog | Player 0's |
| 99 | View, override, and camera | 14.5 s | No | Player 0's |
| 2 | None | 0.29 s | Yes, with their fog of war | The agents' |
| 3 | View, override, and camera | 0.27 s | Yes, under player 0's fog, with a unit flag of each | Player 0's |

Turns 96 to 99 are from a game with 12 civs, recorded at 30 frames a second. Turns 2 and 3 are from a new game, recorded at 60.

Date checked: running game on Windows on 2026-12-22.
