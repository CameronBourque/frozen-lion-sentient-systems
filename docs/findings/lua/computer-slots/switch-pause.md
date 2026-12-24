# Why a late switch pauses the game

Status: confirmed. In a running game on Windows, the pause of about 4 s at each late switch came from the city banner script of the Barbarian Clans mode. With its color calls skipped, a switch took 0.16 s.

What the game does during the pause when the human player changes late in a game. The stalls of minutes are in [switch-stalls.md](switch-stalls.md), and a freeze and two crashes are in [stall-cause.md](stall-cause.md). Part of [computer slots](README.md).

## Questions

1. Where should a fix go? The core mod can't edit the game's script. The test changed the banners' UI state through the tuner.
2. With the fix, does a new city still get the right colors?
3. Does the fix also end the stalls of minutes, or the failures with the [panels override](own-panels.md#method)?

## What we know now

Confirmed on Windows, 2026-12-23, on turn 96 of a game with 12 civs, two agents in human seats, and the plain switch:

- **The game reads its color files again for every banner.** `CityBanner:Initialize` in `DLC/BarbarianClansMode/UI/Replacements/CityBannerManager_BarbarianClansMode.lua` calls `UI.RefreshColorSet()` and `UI.RebuildColorDB()`.
- **A switch builds every banner again.** `OnLocalPlayerChanged` in Expansion 2's `CityBannerManager.lua` does it. One switch made 922 of these calls, 461 of each.
- **The calls are the pause.** With both skipped, four switches took 0.15 to 0.17 s. With them back in the same game, four took 3.76 to 3.89 s.
- **Most of the time is one of the two.** In samples of the main thread, 84% of a slow switch was in one of these functions and 8% in the other. At least a third of the switch was opening, reading, and closing files.
- **The colors stay right at a switch.** With the calls skipped, `UI.GetPlayerColors` gave the same colors for players 0 to 62, and the banners and borders near your capital looked the same.
- **The script needs the calls for a new city.** Its comment says that a city added during the game needs the colors rebuilt. A switch adds none.
- **Only this mode has the script.** The mode's `.modinfo` loads it with the criteria `BarbarianClansMode`, and the save has the mode on. From files. A late game without the mode wasn't timed.
- **DeDesync shortens the pause.** With that mod on, the same switches took 0.36 to 0.39 s. With it off, they took 4.40 to 4.51 s. The names in its DLL include hooks on loading colors. What they change wasn't checked.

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

6. Put the calls back, and time the switches a third time.
7. For DeDesync, turn the mod on or off with `Modding.EnableMod` or `Modding.DisableMod` in `MainMenu`, and restart the game.

## Results

| DeDesync | Color calls | Switch to `LocalPlayerChanged` |
| --- | --- | --- |
| On | Made | 0.36, 0.39, 0.36, and 0.37 s |
| Off | Made | 4.43, 4.48, 4.40, and 4.51 s, while sampled |
| Off | Skipped | 0.15, 0.17, 0.16, and 0.16 s |
| Off | Made again | 3.79, 3.85, 3.76, and 3.89 s |

Date checked: running game on Windows and the game files on 2026-12-23.
