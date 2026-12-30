# Your screen in a local game

Status: open. In a local game on Windows, the four fixes kept your camera, panels, and fog of war while two agents took their turns, except for a trader's flag and a Great Wall. Both games with the fixes failed within four rounds: one crashed, and one froze. The panels override is the likely cause.

Whether the [four fixes](your-screen-switch.md#the-fixes) for a hosted game keep your screen in a local one, and whether an agent's orders disturb your turn. How long the turn ends pause the game is in [late-turn-ends.md](turns/late-turn-ends.md#in-a-local-game).

## Questions

1. How can your panels stay yours without the override? Without it, the agents' top panel and turn button [show for about 5 s](../lua/computer-slots/switch-pause.md#whole-rounds-with-the-first-pause-gone) a round. Every late local game with it crashed or froze, and none without it did, as [stall-cause.md](../lua/computer-slots/stall-cause.md#which-fix-it-comes-with) says.
2. Why did an agent's Great Wall show through your fog, and which call hides it? It was seen once, with all four fixes on.

## What we know now

Confirmed on Windows from recordings of the game window and the logs, 2026-12-23, on turns 96 to 99:

- **The camera stays still.** It didn't move from the end of your turn to the switch back to you, in any full round. It was over player 1's capital in one round and player 2's in another.
- **The camera moves later for the game's own reasons.** While the AIs played, it moved to a unit of yours that an enemy city bombarded, and stayed there. An AI's request opened its leader screen.
- **The panels stay yours.** The top panel, the world tracker, and the minimap were player 0's during both agents' turns. A spy's mission list that was open stayed open during player 1's turn, and closed when it ended.
- **An agent's orders don't start your turn again.** Each agent moved one unit before the switch to it and one after it. All of the moves checked reached their tile, and your turn stayed over until the round ended.
- **A trader's flag can stay on fogged land.** Traders move when their player's turn ends. The game sets a flag's fog state only on a visibility event, so the flag of a trader that walks out of your sight stayed up until the next switch, for about 8 to 10 s.
- **A second check hides it.** With the flag checked again on `Events.UnitMoved` and `Events.UnitMoveComplete`, both flags on turn 96 went away as soon as the units moved, and none stayed up on turn 98.
- **The agent players mod keeps the flags yours by itself.** In a new hosted game with no other mods, no flag showed for a unit that player 0 couldn't see, in 7 rounds with two agents. Player 0's own flags stayed up through every switch. Confirmed, 2026-12-30.

  A scout that walked out of sight during its player's switch lost its flag with the move, 0.2 s before the game's own event.
- **A plain tile check isn't enough.** In a round with the game's own rule, a submarine of player 1's showed 2 tiles from player 0's scout during player 1's switch. Player 0 saw the tile, but hadn't found the submarine. Confirmed, 2026-12-30.
- **An agent brings up other players' flags too.** At the switches, the game asked for the flags of barbarians and of player 5 on land that player 0 couldn't see. Confirmed, 2026-12-30.
- **The game can ask for a flag too early.** It asked for a barbarian's flag while the unit's tile was still out of player 0's sight, and didn't ask again once the unit was in view. A check that only hides left that flag down. Confirmed, 2026-12-30.
- **The Barbarian Clans icons still work.** After a bribe, the clan's warrior showed the bribe icon, and still did a round later. The incite icon wasn't tried. Confirmed, 2026-12-30.
- **An agent's Great Wall can show through your fog.** About 1 s after the switch back to you on turn 96, player 2's wall was drawn in full color near its capital. Part of it stood on land you hadn't explored.
- **The Great Wall has an update step of its own.** It is China's own improvement, not a wonder. `CivilizationVI.exe` names `GreatWallSystem_Update` apart from `FOWContext_Update`, whose name fits the fog of war. From game files, 2026-12-30.
- **Lua can show a tile you can't see.** `NaturalWonderPopup.lua` does it with `UI.AddTemporaryPlotVisibility(name, plots, RevealedState.VISIBLE)`, and undoes it with `UI.ClearTemporaryPlotVisibility(name)`.

  No script in the game passes `RevealedState.HIDDEN`. From game files, 2026-12-30.
- **A black frame isn't the switch.** The window went black for about 0.1 s once, at the moment the game logged that its window was no longer in front.

## Method

1. Load the game and end the agents' turns as [late-turn-ends.md](turns/late-turn-ends.md#local-game) says, with the four fixes in [your-screen-switch.md](your-screen-switch.md#method). Give the switch in its step 6 the reseat of the one-call switch.
2. On each agent's turn start, move a land unit to a free tile next to it with `SentientSystems_MoveUnit`. Switch to the agent 3 s later, move another unit, and end its turn 2 s later.
3. Before you end your turn, move the camera over an agent's capital. Record the window as [your-screen-switch.md](your-screen-switch.md#method) says.
4. In `UnitFlagManager`, add the second check after the flag fix:

	```lua
	local function recheck(player, unit)
		local flag = (player == 1 or player == 2) and GetUnitFlag(player, unit)
		if flag and flag.m_IsCurrentlyVisible then flag:SetFogState(RevealedState.VISIBLE) end
	end
	Events.UnitMoved.Add(recheck)
	Events.UnitMoveComplete.Add(recheck)
	```

5. In the same state, print each flag of an agent's unit that shows on a tile you can't see. Don't call the check from another UI state, so that the test adds no calls between states.
6. Compare each frame of the recording with the one before it.

## Results

| Game | Turn | Camera over | Second flag check | Result |
| --- | --- | --- | --- | --- |
| 1 | 96 | Your land | No | Two flags stayed on fogged land |
| 1 | 97 | Player 1's capital | No | No flag stayed |
| 1 | 98 | Your land | No | One trader's flag stayed on fogged land |
| 1 | 99 | Player 2's capital | No | The game crashed at the switch to player 1 |
| 2 | 96 | Player 2's capital | Yes | Both flags were hidden. The Great Wall showed |
| 2 | 97 | A trader's route | Yes | No flag stayed |
| 2 | 98 | Player 1's capital | Yes | The game froze at the switch to player 2 |

In game 1, a check in another UI state read the flags on each game event. Game 2 didn't have it.

Date checked: running game on Windows on 2026-12-23 and 2026-12-30, and the game files on 2026-12-30.
