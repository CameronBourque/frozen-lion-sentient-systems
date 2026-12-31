# Fog of war check

Status: confirmed. In two saves with 12 civs, the state and the choices of two players held only what each could see or had met, while another player was the local player. No agent played in them.

Whether the core mod gives a player's agent only what that player's own screens would show, checked against the game for two players. What a player can know about a tile is in [tile-visibility.md](tile-visibility.md).

## Questions

None open.

## What we know now

Confirmed on Windows on 2026-12-30, except where a bullet says otherwise.

### Tiles

- **Each state holds the revealed tiles and no others.** In 10 reads, 5 for each player, every tile matched `PlayersVisibility` in `GameCore_Tuner`, with the right one of visible and fogged.
- **It keeps up with an agent's moves.** After each player's new scout moved, the state had the new tiles, and the UI side's `PlayersVisibility` didn't. [agent-reads.md](../tuner/agent-reads.md#visibility) says why.

### Rivals

- **Cities are on revealed tiles, and units on visible ones.** None was extra. The only ones missing were spies and a nuclear submarine, which [stealthy-units.md](stealthy-units.md) covers.
- **No unmet player's name was in any text of the reads.**
- **An unmet player's ID shows only where the game shows it.** Player 1 had the ID of player 3, unmet, as the owner of tiles, of a city, and of a city to spy on. All were on revealed tiles.

  The tile tooltip names the owner of a revealed tile, and the Espionage screen lists a city on one, each with no check for a met player. Confirmed in files, in `PlotToolTip.lua` and `EspionageOverview.lua`.
- **Elsewhere, an unmet player has `unmet` in place of the ID.** The results list the sections checked.

## Method

1. Load a save with several human seats, late enough that a player has met only some of the others. Stay the local player, and read the other seats.
2. In `SentientSystemsCore_UI`, list who each player has met with `GetDiplomacy():HasMet`. List every player's names, cities, and units.
3. In `GameCore_Tuner`, read `IsRevealed` and `IsVisible` of `PlayersVisibility[playerID]` for every plot.
4. Read each player's state, choices, and trees with `npm run state -- <playerID>`. In the same turn, compare the tiles, cities, and units with steps 2 and 3.
5. Search every key that can hold a player ID for an unmet player's, and every text for an unmet player's names and hidden cities. Check each hit against the screen that shows it.
6. Create a scout for each player with `UnitManager.InitUnit`, move it, and repeat.
7. For an unmet founder's city, convert one to the player's religion. For an unmet suzerain, give a city-state envoys from an unmet player.

For the World Congress and emergencies, see [world-congress.md](../choices/world-congress.md#method) and [emergencies.md](../choices/emergencies.md#method).

## Results

Two saves of one game on a 106 by 66 map, with seats 0, 1, and 2 human and player 0 the local player. The first was in a Special Session, and the second in a regular one. Player 1 hadn't met player 3 in the first save's turn 110, and player 2 hadn't met player 4 in any read.

Each cell has the same count in the state and in the game:

| Read | Player | Revealed tiles | Visible tiles | Rival cities | Rival units |
| --- | --- | --- | --- | --- | --- |
| First save, turn 110 | 1 | 1,650 | 389 | 48 | 72 |
| First save, turn 110 | 2 | 790 | 274 | 20 | 9 |
| After a new scout each | 1 | 1,668 | 407 | 49 | 76 |
| After a new scout each | 2 | 799 | 288 | 20 | 13 |
| First save, turn 111 | 1 | 5,078 | 1,028 | 78 | 159 |
| First save, turn 111 | 2 | 799 | 290 | 20 | 11 |
| Second save, turn 111 | 1 | 4,581 | 1,039 | 75 | 164 |
| Second save, turn 111 | 2 | 790 | 270 | 20 | 9 |
| Second save, turn 112 | 1 | 4,581 | 841 | 75 | 143 |
| Second save, turn 112 | 2 | 790 | 276 | 20 | 7 |

The unit counts leave out the spies and the submarine. After the scouts, the UI side still had 1,650 and 389 for player 1, and 790 and 274 for player 2.

The sections with an unmet player:

- **Relationships, great people, envoys, eras, victories, and the scoreboard.** Each had `unmet` entries, and no ID.
- **Religion.** A city of player 3's, converted to player 1's religion, read `unmet` with 12 followers, and no owner or city.
- **Suzerain.** After 6 envoys from player 3 to Anshan, player 1's state had `suzerainUnmet`, and `unmet` with 9 envoys.
- **World Congress and emergencies.** See [world-congress.md](../choices/world-congress.md#results) and [emergencies.md](../choices/emergencies.md#results).

Date checked: running game on Windows on 2026-12-30.
