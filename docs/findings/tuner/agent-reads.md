# An agent's reads outside the local seat

Status: open. While you're the local player, the UI states don't see the tiles that an agent's units uncover until the next switch to that agent. The core mod's gameplay script has the right tiles. An agent's concert spends its moves and does nothing.

The agent's other events arrive, and its other reads match those of the same agent as the local player.

What the core mod reads for an agent in a human seat while you're the local player. Which orders act for the agent then is in [human-seats.md](human-seats.md#what-we-know-now).

## Questions

1. What besides a switch updates an agent's visibility in the UI states?
2. When an agent's unit reveals a stealthy unit, does the UI side know before the next switch? A destroyer next to a submarine didn't reveal it, even with the agent as the local player, so the test had nothing to compare.

## What we know now

Players 0, 1, and 2 were human. Confirmed on Windows, 2026-12-22, except where a bullet says otherwise.

### Reads

- **The state and the choices match while nothing moves.** For players 1 and 2, `SentientSystems_GetState` and `SentientSystems_GetChoices` returned the same JSON with player 0 as the local player and with the agent as it. Only `continents` differed.

  That includes the tiles, rivals, units that need orders, and blockers.
- **The lens's continents are the local player's.** The `continents` list came from them then. It comes from the player's own tiles now, as [continents.md](../state/continents.md#the-state) says.
- **The trees and the per-city reads match.** So did the tech, civic, and governor trees, the tiles for each district and wonder, each city's trade routes, and each great work's moves.
- **The blockers of a new turn are there with no switch.** Player 1 and player 2 each completed a tech as turn 97 began. With player 0 as the local player and no switch since the turn began, each had the research blocker.
- **A choice clears its blocker with no switch.** The civic blocker of player 1 was gone 1.5 s after `SentientSystems_SetCivic`, and the research blockers of players 1 and 2 were gone 1.5 s after `SentientSystems_SetResearch`.
- **A tech that the tuner completes in the middle of a turn adds its blocker late, for any player.** The research blocker was still missing 15 s after player 2's tech, and 3 s after player 0's, who was the local player. A switch to an agent added it for both.
- **A switch during the turn clears an agent's envoy blocker.** Players 1 and 2 each had 1 envoy to send. `ENDTURN_BLOCKING_GIVE_INFLUENCE_TOKEN` was gone after the switch to each, and `GetTokensToGive()` still returned 1. What clears it wasn't checked.

### Visibility

- **An agent's visibility in the UI states is stale until a switch to it.** After player 1's units moved with player 0 as the local player, `PlayersVisibility[1]` in `SentientSystemsCore_UI` kept its old tiles. In `GameCore_Tuner`, it had the new ones.
- **A state built from the UI side lacks those tiles.** `SentientSystems_GetTileStates(1)` returned 1,776 tiles, and 1,792 once its visibility calls went to `GameCore_Tuner`.
- **A check on the UI side refuses a tile that the agent sees.** An attack next to the unit failed with `You can't see that tile.` It went through with the visibility from `GameCore_Tuner`.
- **The local player's visibility is right.** Player 0's counts matched in both states after each step, and so did player 1's as the local player.
- **A switch to the agent updates it.** Both states agreed after each switch to player 1. Player 2, with no switch, stayed at its old counts.
- **A new turn can begin with stale visibility.** After a round that ended with the chain, player 1's counts differed again on turn 97, and still did 8 s later. Player 2's matched.
- **A gameplay script of the core mod's own has the right values.** A test script, added with `AddGameplayScripts`, counted the same tiles as `GameCore_Tuner` after an agent's move.

  It shared `IsVisible` and `IsRevealed` through `ExposedMembers`, and `SentientSystemsCore_UI` got the same counts from them.
- **With those values, an agent's state matches its own seat.** The state for player 1 listed the new tiles and a barbarian builder on one of them, and the attack on it went through. After a switch to player 1, only `continents` differed.
- **The gameplay side can't say which units are hidden.** `PlayersVisibility` has no `IsUnitVisible` there. This rule agreed with the UI side's `IsUnitVisible` for 143 unit types on visible tiles, and for the spies already in the game:
	- The gameplay side decides whether the unit's tile is visible.
	- If `unit:HasHiddenVisibility()` is true, or the unit's `GameInfo.Units` row has `Spy`, the UI side's `IsUnitVisible` decides. Any other unit on a visible tile is visible.
- **A spy needs its own check.** `HasHiddenVisibility()` is false for a spy, but `IsUnitVisible` never showed a rival's. Without the check, player 1's state listed another player's spy.
- **The core mod's state and actions now use those values.** With player 0 as the local player, player 1's state listed the new tiles and a barbarian on one of them, and the attack on it did damage. The UI side still said the tile wasn't visible.

  The state left out another player's spies and a submarine on tiles that player 1 saw. Confirmed on Windows, 2026-12-30.
- **The calls between the states cost no time that shows.** On turn 96, the 1,599 tiles took 8 to 11 ms with the gameplay script's values and with the UI side's. The whole state took 74 to 92 ms with either. Confirmed on Windows, 2026-12-30.

### Events

- **Village rewards, captures, and cancelled moves need no switch.** With player 0 as the local player, `GoodyHutReward`, `UnitCaptured`, and `UnitMoveComplete` fired for player 1, and the core mod added each message to its events. A capture between two agents added one for each.
- **A concert does nothing with no switch.** The `concert` order returned `ok` and the band's moves went to 0. `PostTourismBomb` didn't fire, and the band sold no albums, in 3 of 3 tries. As the local player, player 1's bands performed in 3 of 3.
- **An AI's statement waits as a notification.** See [human-seat-requests.md](../actions/diplomacy/human-seat-requests.md).

## Method

1. Load a save with agents in human seats, as [human-seat-saves.md](human-seat-saves.md#method) says.
2. With player 0 as the local player, read an agent's state, choices, and trees twice. Two equal reads show that nothing changes by itself.
3. Switch to the agent with the one-call switch in [human-seats.md](human-seats.md#method). Wait 5 s after `Game.GetLocalPlayer()` returns the agent, and read them twice again. Switch back, and read them once more. Compare the JSON.
4. Do the same with `SentientSystems_GetPlacement` for each district and wonder that a city can build, `SentientSystems_GetCityRoutes` for each city, and `SentientSystems_GetGreatWorkMoves` for each great work.
5. For a new turn's blockers, set each agent's research to 1 below its cost with `ChangeCurrentResearchProgress` in `GameCore_Tuner`. End the turn with the chain in [human-seats.md](human-seats.md#method), and call `SentientSystems_GetBlockerState` for each agent before any other switch.
6. For a blocker in the middle of a turn, complete the research of an agent and of player 0 the same way, and read their blockers before and after a switch.
7. For visibility, count the plots with `IsVisible` and `IsRevealed` in `SentientSystemsCore_UI` and in `GameCore_Tuner`. Create a scout at the edge of the player's revealed land with `UnitManager.InitUnit`, move it, and count again. Do it for an agent and for player 0.

	Count again with `SentientSystems_IsTileVisible` and `SentientSystems_IsTileRevealed` in `SentientSystemsCore_UI`, and compare the tiles in `SentientSystems_GetTileStates`. For the rule, create one unit of each type as the barbarians on tiles that the agent sees.
8. For the events, log `GoodyHutReward`, `UnitCaptured`, `PostTourismBomb`, and `UnitMoveComplete`, and read `SentientSystems_GetEventMessages` after each step. Create the units with `UnitManager.InitUnit`:
	- **Village.** Set `IMPROVEMENT_GOODY_HUT` next to a scout, and move the scout onto it.
	- **Captures.** Attack a barbarian builder with an agent's knight. Then declare war between the agents, and take one's builder with the other's knight. If the tile isn't visible, share the visibility calls from `GameCore_Tuner`.
	- **Cancelled move.** Send a warrior to a tile 5 away, and turn that tile into a mountain with `TerrainBuilder.SetTerrainType` in the next call.
	- **Concert.** Put a rock band on another player's wonder with `UnitManager.PlaceUnit`, then call `UnitManager.RestoreMovement`. Name it with `UnitCommandTypes.NAME_UNIT`, and give it the `concert` order.

## Results

The reads on turn 96 of a game with 12 civs, with each agent away from the local seat and in it:

| Read | Player 1 | Player 2 |
| --- | --- | --- |
| State | 7 cities, 37 units, and 1,580 tiles. Only `continents` differs, with 6 away and 5 in the seat | 6 cities, 17 units, and 759 tiles. The same |
| Choices, and the three trees | The same | The same |
| Tiles for a district or wonder | The same in 30 reads | The same in 32 reads |
| Trade routes of a city | The same in 7 reads | The same in 6 reads |
| Moves of a great work | The same in 5 reads | The same in 5 reads |

Neither agent had an event, an open session, or a proposal, so those sections were empty in every read.

The visible and revealed tiles that each state counted, on turn 96 unless the row says otherwise:

| Step | Player | Local player | `SentientSystemsCore_UI` | `GameCore_Tuner` |
| --- | --- | --- | --- | --- |
| Before a new scout | 1 | 0 | 684 and 1,776 | 684 and 1,776 |
| 3.5 s after it | 1 | 0 | 684 and 1,776 | 695 and 1,784 |
| After its move | 1 | 0 | 684 and 1,776 | 688 and 1,786 |
| After more units, and a switch | 1 | 1 | 710 and 1,792 | 710 and 1,792 |
| The same time | 2 | 1 | 223 and 759 | 298 and 812 |
| 0.5 s after a new scout | 1 | 1 | 668 and 1,764 | 668 and 1,764 |
| 0.5 s after a new scout | 0 | 0 | 1,368 and 4,867 | 1,368 and 4,867 |
| The start of turn 97 | 1 | 0 | 701 and 1,823 | 694 and 1,829 |
| The start of turn 97 | 2 | 0 | 317 and 841 | 317 and 841 |

The same counts for player 1 with the test script, on turn 96 after a fresh load:

| Step | Local player | `SentientSystemsCore_UI` | `GameCore_Tuner` | Test script | UI through the test script |
| --- | --- | --- | --- | --- | --- |
| Before a new knight | 0 | 429 and 1,580 | 429 and 1,580 | 429 and 1,580 | 429 and 1,580 |
| After its move | 0 | 429 and 1,580 | 448 and 1,604 | 448 and 1,604 | 448 and 1,604 |
| After an attack, and a switch | 1 | 448 and 1,609 | 448 and 1,609 | 448 and 1,609 | 448 and 1,609 |

The same counts in the core mod's state, on turn 96 of the same save, with player 0 as the local player:

| Step | `PlayersVisibility` in `SentientSystemsCore_UI` | `SentientSystems_GetTileStates(1)` |
| --- | --- | --- |
| Before a new knight | 429 and 1,580 | 429 and 1,580 |
| After it | 429 and 1,580 | 448 and 1,599 |

Player 1's events:

| Event | Player 0 as the local player | Player 1 as the local player |
| --- | --- | --- |
| Village reward | Noted, a relic | Noted, small gold |
| Builder captured from barbarians | Noted | Noted |
| Builder lost to player 2 | Noted for both players | Noted for both players |
| Move cancelled | Noted | Noted |
| Concert | 3 tries, and none performed | 3 tries, and each performed and was noted |

Date checked: running game on Windows on 2026-12-22 and 2026-12-30.
