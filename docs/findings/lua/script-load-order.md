# Load order of a mod's scripts

Status: confirmed. In each start tested in a running game on Windows, the core mod's gameplay script loaded before its UI script.

Which of one mod's two script types loads first, so that one can use what the other puts in `ExposedMembers`. The order between the UI scripts of two mods is in [contexts.md](contexts.md#what-two-mods-share).

## Questions

1. Does the gameplay script load first in a local game too?
2. Which of two mods' gameplay scripts loads first?

## What we know now

- **The gameplay script loads first.** It did in single-player and hosted games, new and loaded, on turn 1 and on turn 85. The UI script read what the gameplay script had put in `ExposedMembers`. Confirmed, 9 starts, 2026-12-30.
- **A save from before the script loads with it.** A save made when the core mod had no gameplay script ran the new one, in two of two loads. Confirmed, 2026-12-30.

## Method

1. End the gameplay script and the UI script each with a line that adds a letter to a list in `ExposedMembers` and prints the list:

	```lua
	ExposedMembers.SSProbeLog = ExposedMembers.SSProbeLog or {}
	table.insert(ExposedMembers.SSProbeLog, "G")
	print("SSPROBE", table.concat(ExposedMembers.SSProbeLog))
	```

2. Restart the game. Start a new game with the calls in [front-end/game-setup.md](front-end/game-setup.md#what-we-know-now), and [auto-start](front-end/auto-start.md#method) on.
3. Save it with `Network.SaveGame`. Load it with `Network.LoadGame` in `MainMenu`, and again in `InGame`.
4. Load a save from before the gameplay script.
5. Host a game with two human seats, as [multiplayer.md](../tuner/multiplayer.md#method) says. Save it, and load it as [human-seat-saves.md](../tuner/human-seat-saves.md#method) says.
6. Read the lines in `Lua.log`.

## Results

| Start | Runs | First script to load |
| --- | --- | --- |
| New single-player game after a restart | 2 | Gameplay |
| Load from the main menu | 1 | Gameplay |
| Load from the main menu of a save from before the gameplay script, on turn 85 | 2 | Gameplay |
| Load from the game | 2 | Gameplay |
| New hosted game with two human seats | 1 | Gameplay |
| Load of that hosted game | 1 | Gameplay |

Date checked: running game on Windows on 2026-12-30.
