# Why a late switch pauses the game

Status: confirmed. In a running game on Windows, a late switch paused the game twice. The first pause, about 4 s, came from the city banner script of the Barbarian Clans mode, and skipping its color calls removed it.

The second, 0.4 to 3.5 s, is the game's own event queue. With the first one gone, a round with two agents paused about 8 s, where it had paused about 14 s.

What the game does during the pause when the human player changes late in a game. The stalls of minutes are in [switch-stalls.md](switch-stalls.md), and a freeze and two crashes are in [stall-cause.md](stall-cause.md). Part of [computer slots](README.md).

## Questions

1. Can the second pause be shortened? It would take a DLL, or a way to keep your fog of war with fewer events.
2. Does the fix also end the stalls of minutes, or the crashes with the [panels override](own-panels.md#method)? A [freeze](stall-cause.md#the-second-freeze) still came with it.

## What we know now

Confirmed on Windows, 2026-12-23, on turn 96 of a game with 12 civs, two agents in human seats, and the plain switch:

### The first pause

- **The game reads its color files again for every banner.** `CityBanner:Initialize` in `DLC/BarbarianClansMode/UI/Replacements/CityBannerManager_BarbarianClansMode.lua` calls `UI.RefreshColorSet()` and `UI.RebuildColorDB()`.
- **A switch builds every banner again.** `OnLocalPlayerChanged` in Expansion 2's `CityBannerManager.lua` does it. One switch made 922 of these calls, 461 of each.
- **The calls are the first pause.** With both skipped, `Events.LocalPlayerChanged` came 0.15 to 0.17 s after four switches. With them back in the same game, it came after 3.76 to 3.89 s.
- **Most of the time is one of the two.** In samples of the main thread, 84% of a slow switch was in one of these functions and 8% in the other. At least a third of the switch was opening, reading, and closing files.
- **The colors stay right at a switch.** With the calls skipped, `UI.GetPlayerColors` gave the same colors for players 0 to 62, and the banners and borders near your capital looked the same.
- **The script needs the calls for a new city.** Its comment says that a city added during the game needs the colors rebuilt. A switch adds none.
- **The fix works from a mod's own file.** `CityBannerManager_SentientSystemsAgents.lua` of the agent players mod skips the calls inside `OnLocalPlayerChanged`. In a new game with 58 added cities and DeDesync off, a switch took 0.08 to 0.10 s with it, and 0.58 to 0.61 s with the calls made again.

  Each switch built 68 banners. Confirmed, 2026-12-30.
- **A new city still gets its colors.** After 15 switches in that game, a new city of player 0 made both calls. Its banner and borders had player 0's colors, and `UI.GetPlayerColors` returned the same ones for players 0 to 3. Confirmed, 2026-12-30.
- **Only this mode has the script.** The mode's `.modinfo` loads it with the criteria `BarbarianClansMode`, and the save has the mode on. From files. A late game without the mode wasn't timed.
- **DeDesync shortens the first pause.** With that mod on, the same switches took 0.36 to 0.39 s. With it off, they took 4.40 to 4.51 s. The names in its DLL include hooks on loading colors. What they change wasn't checked.

### The second pause

- **The game freezes again after `LocalPlayerChanged`.** With the first pause gone, no game event arrived for 3.3 to 3.5 s after the switch to player 1, 2.0 to 2.2 s after the one to player 2, and 1.5 to 1.6 s after the one back.
- **It's the check for duplicate events.** In samples, 65% of the freeze after a switch to an agent was in the function at `0x6d850` in `CivilizationVI.exe`. It compares each event in its queue with every one it has already kept, so the time grows with the square of the number of events.
- **Keeping your fog of war makes it longer.** The [second call](kept-view.md#what-we-know-now) brings more visibility events. With it, a switch to an agent froze the game for 3.0 s, and without it for 0.4 to 0.7 s. The switch back took 1.4 to 1.5 s either way.
- **DeDesync hardly shortens it.** With that mod on, the same switches froze the game for 2.6 to 2.8 s and 1.4 to 1.5 s.

### Whole rounds with the first pause gone

- **Ten rounds with orders passed.** Turns 96 to 105 had no crash, freeze, or timed-out request, with the test DLL, without DeDesync, and with the view call, the camera hold, and the flag check. Each switch reached `LocalPlayerChanged` in 0.1 s.
- **A round pauses about 8 s for two agents.** Over three rounds with no orders and no waits, it took 8.0 to 8.4 s from the first switch until the game ran again after the last.
- **An agent's panels show for about 5 s of it.** Without the panels override, the top panel, the leaders' scores, the notifications, and the turn button became the agents' for 5.2 s in each of the two rounds measured.
- **The rest of the screen stays yours.** The map, fog of war, camera, minimap, and world tracker were player 0's all through, except for the world tracker in a few frames.

## Method

1. Load the save in [switch-stalls.md](switch-stalls.md#method) as a local game, and make the agents' seats human as [local-human-seats.md](../../tuner/local-human-seats.md#method) says.
2. In player 0's turn, switch to player 1, back, to player 2, and back, 6.5 to 9 s apart. Time each from the call to `Events.LocalPlayerChanged`.
3. Sample the main thread's stack about every 15 ms from another process, with `SuspendThread` and `StackWalk64`. Group the samples by the function starts in each file's `.pdata` section.
4. Find the Lua name of a function in the code of `CivilizationVI.exe` that registers it.
5. Skip the calls in the `CityBannerManager` state, and time the switches again. `UI` can't be written to, so point the state's global at a wrapper:

	```lua
	local real = UI
	UI = setmetatable({ RefreshColorSet = function() end, RebuildColorDB = function() end }, { __index = real })
	```

	To skip them only during a switch, remove the state's `OnLocalPlayerChanged` from `Events.LocalPlayerChanged`. Add a function that turns the skipping on, calls it, and turns the skipping off.

6. Put the calls back, and time the switches a third time.
7. For DeDesync, turn the mod on or off with `Modding.EnableMod` or `Modding.DisableMod` in `MainMenu`, and restart the game.
8. For the second pause, time the gap between two `Events.GameCoreEventPublishComplete` events around the switch.
9. For whole rounds, play them as [local-screen.md](../../tuner/local-screen.md#method) says, without the override. Then play three that end each agent's turn on `LocalPlayerChanged`, and record the window.

## Results

To `LocalPlayerChanged`:

| DeDesync | Color calls | Time |
| --- | --- | --- |
| On | Made | 0.36, 0.39, 0.36, and 0.37 s |
| Off | Made | 4.43, 4.48, 4.40, and 4.51 s, while sampled |
| Off | Skipped | 0.15, 0.17, 0.16, and 0.16 s |
| Off | Made again | 3.79, 3.85, 3.76, and 3.89 s |

With the mod's own file, on turns 1 to 5 of the new game, from the end of a turn to `LocalPlayerChanged`:

| Turn | Color calls | To player 1 | To player 2 | Back |
| --- | --- | --- | --- | --- |
| 1 | Skipped | 0.10 s | 0.09 s | 0.10 s |
| 2 | Made | 0.61 s | 0.59 s | 0.59 s |
| 3 | Skipped | 0.09 s | 0.09 s | 0.08 s |
| 4 | Made | 0.60 s | 0.58 s | 0.58 s |
| 5 | Skipped | 0.09 s | 0.08 s | 0.09 s |

The gap between game events, with the color calls skipped:

| DeDesync | Fog of war kept | To player 1 | Back | To player 2 | Back |
| --- | --- | --- | --- | --- | --- |
| Off | No | 0.71 s | 1.46 s | 0.42 s | 1.42 s |
| Off | Yes | 2.99 s | 1.51 s | 3.02 s | 1.48 s |
| On | No | 0.63 s | 1.45 s | 0.37 s | 1.38 s |
| On | Yes | 2.59 s | 1.45 s | 2.81 s | 1.44 s |

Date checked: running game on Windows on 2026-12-23 and 2026-12-30, and the game files on 2026-12-30.
