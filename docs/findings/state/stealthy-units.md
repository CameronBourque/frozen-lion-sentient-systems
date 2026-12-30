# Stealthy units

Status: confirmed. `CombatManager.GetBestDefender` returns a stealthy unit exactly when the player has found it, for any player and with no switch. `IsUnitVisible` never shows one that belongs to someone else.

How to tell whether a player sees another player's stealthy unit, such as a submarine, a privateer, or a Ranger with Camouflage. The core mod's use of it is in [design/core/mod/state.md](../../design/core/mod/state.md#visibility).

## Questions

None open.

## What we know now

Confirmed on Windows, 2026-12-30, in a game with Gathering Storm.

### What finds a stealthy unit

- **Any unit finds one on the next tile.** A frigate found a privateer beside it, and not one that was 2 tiles away on a visible tile. A warrior did the same with a Ranger.
- **A unit that sees hidden units finds one at any distance that it sees.** A destroyer found a privateer from 2 and 3 tiles away, and a submarine from 2.
- **A city center shows the ship in it.** The privateers in two rival cities showed from 1 and 2 tiles away.
- **It hides again when nothing finds it.** The flag went away once the frigate or the warrior moved off.

### What the game marks

- **The flag follows an event.** `UnitFlagManager.lua` shows a flag when `Events.UnitVisibilityChanged` says so. The event fires for the local player's view, so it says nothing about an agent beside you.
- **`IsUnitVisible` is wrong for a stealthy unit.** `PlayersVisibility[playerID]:IsUnitVisible(unit)` was `true` for the player's own stealthy units, and `false` for each rival's one, also while its flag showed. A round's end didn't change it.
- **The stealth layer can't be read.** `VisibilityLayerTypes.STEALTH` exists, but `GetLayerValue` returns nothing for it. `GetVisibilityCount` in `GameCore_Tuner` returned the same count with it and without it.

### The call that knows

`CombatManager.GetBestDefender(componentID, x, y)` returns the owner and the ID of the unit that would defend the tile, and nothing when the player finds none there.

- **It matches the flag.** It did in each row of the results, with the viewer near and away.
- **It works for an agent beside you.** With player 0 as the local player, player 1's answers followed player 1's own units, in the UI states and in `GameCore_Tuner`.
- **The attacker can be anywhere.** A city's component ID works, and so does nearly any unit's, a builder's too. A spy, a trader, and a missionary find nothing.
- **War doesn't matter.** It found the units of a player at peace and those of the barbarians.
- **A stealthy unit comes before the others on its tile.** With a builder or a tank on the same tile, it returned the privateer when it was found, and the other unit when it wasn't.

### Spies

`HasHiddenVisibility()` is `false` for a spy, so a spy needs its own check. The game never showed another player's spy, and `GetBestDefender` returned none.

## Method

1. Load a game with two human seats, as [human-seat-saves.md](../tuner/human-seat-saves.md#method) says.
2. In `GameCore_Tuner`, create a privateer for another player on a coast tile with `UnitManager.InitUnit`, and a unit of the viewer 1 to 3 tiles away. On an ocean tile, the game puts the ship somewhere else.
3. For Camouflage, call `unit:GetExperience():SetPromotion` with the index of `PROMOTION_CAMOUFLAGE` on a Ranger.
4. In the `UnitFlagManager` state, read `GetUnitFlag(owner, id).m_eVisibility`. 2 is visible, and 0 is hidden.
5. Compare it with `GetBestDefender` from a city of the viewer, and with `IsUnitVisible`.
6. Move the viewer's unit away and back with `UnitManager.MoveUnit`, one tile at a time, and compare again.
7. For an agent, do the same with player 1's units while player 0 is the local player. Then compare with `SentientSystems_GetRivalUnitStates(1)`, and attack a barbarian's privateer with `SentientSystems_UnitAction`.

## Results

Player 0 as the viewer and the local player. `IsUnitVisible` was `false` in every row where it was read:

| Stealthy unit | Viewer | Flag | `GetBestDefender` |
| --- | --- | --- | --- |
| Privateer | Frigate at 1 | Shown | The privateer |
| Privateer | Frigate at 2 | Hidden | Nothing |
| Privateer | Destroyer at 2 and at 3 | Shown | The privateer |
| Privateer with a builder, or with a tank | Frigate at 1 | Shown | The privateer |
| Privateer with a builder, or with a tank | Frigate at 2 | Hidden | The builder, or the tank |
| Barbarian privateer | Frigate at 1 | Shown | The privateer |
| Barbarian privateer | Frigate at 2 | Hidden | Nothing |
| Ranger with Camouflage | Warrior at 1 | Shown | The Ranger |
| Ranger with Camouflage | Warrior at 2 | Hidden | Nothing |
| Privateer in a city center | Frigate at 1 and at 2 | Shown | The privateer |

Player 1, with player 0 as the local player and the core mod's check in use:

| Step | Result |
| --- | --- |
| A destroyer at 2 and at 3 | The state lists the privateer |
| A frigate at 2, then moved beside it | Not listed, then listed 1.5 s after the move |
| An attack on a barbarian's privateer at 1 | Went through, and did 52 damage |
| An attack on one at 2 | Refused as no target, and the reason doesn't name the ship |
| Rival spies on visible tiles | 4, and none listed |

The rival units of player 0 took 2 ms to list with the check, and under 1 ms without it.

Date checked: running game on Windows on 2026-12-30.
