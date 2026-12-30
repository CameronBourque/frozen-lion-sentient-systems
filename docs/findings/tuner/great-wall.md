# An agent's Great Wall under your fog

Status: confirmed. In a hosted game on Windows, an agent's Great Wall shows through your fog of war at the switches that keep your view. It is a bug in how the game draws the wall, and no safe call from Lua that we tried stops it.

Why the wall shows, and what each fix did. The switch is in [kept-view.md](../lua/computer-slots/kept-view.md).

## Questions

1. Does the wall also show after a switch with no view call? Only switches that keep your view were pictured.
2. Do players see it in ordinary games? It is said to be a known fault of the game's renderer. Two web searches on 2026-12-30 found no report of it. Unconfirmed.
3. Did the second flip cause [the crash](#the-crash)? It was seen once. To find out, play the same late rounds with the flip and without it.

## What we know now

Confirmed on Windows, 2026-12-30, unless a line says otherwise:

- **It shows in full color while an agent has the seat.** The land around it stays in your fog. Late in a game, that lasted about 3 s for each switch to the wall's owner.
- **A piece can stay after the round.** On a tile you haven't explored, the wall stayed in full color after your seat came back, and was still there on the next turn. On explored tiles, it went back to the look of the fog within about 1 s.
- **Two view changes in one frame cause it.** Each switch sets the local observer to the agent and back to you in one frame. With a pause between the two, the wall always ended right.
- **The bug is the game's, and our switch sets it off.** The wall went wrong from two calls of the game's own `PlayerManager.SetLocalObserverTo`, sent from the tuner. The agent players mod wasn't loaded in that game, and no seat changed.
- **The result alternates.** The same two changes, repeated with pauses between, left the wall right, wrong, right, and wrong. So a call that seems to repair it may only flip it.
- **A second flip each round can land it right.** The wall then only flickers. It ended right in 4 of 4 rounds of a small game, and in the one late round that started right. A late round that started wrong ended wrong.
- **A late game crashed with the second flip.** It was the first round of the test that flipped the wall after your seat came back. See [the crash](#the-crash).
- **Nothing else we tried changes how it ends.** The [results](#results) list each call.
- **More view changes cost time.** Late in a game, a second pair of changes at each switch took the switches of two agents from 5.5 s to 14.0 s. Timed in one round each.
- **The game's program draws it, not the gameplay DLL.** `CivilizationVI.exe` and `CivilizationVI_DX12.exe` name `GreatWallSystem_Update`, and the gameplay DLLs of Gathering Storm don't. So a hook in the DLL that [our mod can load](../dll/loading.md) wouldn't reach it. From game files.
- **It is one civ's improvement.** Only China builds it, so a game with no agent as China doesn't have the problem. From game files.

## Method

1. Host a game with an agent as China. Use a late save with a wall, or place `IMPROVEMENT_GREAT_WALL` on a row of the agent's tiles with `ImprovementBuilder.SetImprovementType`. Leave part of the row unexplored by player 0.
2. Move the camera over the wall.
3. In `GameCore_Tuner`, set the observer to the agent, wait, and set it to 0. Take a picture: this is the clean start.
4. Call `PlayerManager.SetLocalObserverTo` for the agent and for 0 in one command. Wait 4 s, take a picture, and repeat it at least three times. One try can't tell a repair from a flip.
5. For whole rounds, end the agents' turns with the mod's own switches, and record the window. Don't set the observer by hand between rounds, because that resets the wall.

## Results

The late game was on turns 96 to 101, with player 2 as China and 10 wall tiles, one of them unexplored. The small game was new, with 9 wall tiles, 5 of them unexplored.

| Tried | Game | Result |
| --- | --- | --- |
| Set the observer to you again after the switch back | Late | The piece stayed |
| `UI.AddTemporaryPlotVisibility` with `RevealedState.HIDDEN`, after the switch | Late | The piece stayed. The land changed |
| The same call before the view changes | Late | Right, wrong, right, as without it |
| Another player between the two view changes, in one frame | Small | The unexplored part stayed in full color |
| Both view changes again, one frame after each switch | Small | It showed for 2 to 3 frames a round, and ended right in 4 of 4 rounds |
| The same | Late | It showed for 8.8 s in one round. That round started right and ended right. Another started after a round without it, and ended wrong |
| Both view changes again, after your seat is back | Late | The game crashed in the first round |
| The agent's view set once more in the next switch | Late | The piece was there after the round. The switches took 9.9 s, and 5.7 s without it |

### The crash

- **Where.** `CivilizationVI.exe` read a bad address at `0x581187`, under `WorldView::AsyncUpdateManager::Update` and `WorldView_Update`. That is the code that draws the map. The stack names no script and no wall.
- **When.** It came about 8 s into the round. The game's last errors, about 2 s earlier, fit the switch back to you, and the flips were set to start right after it. The round's own log was lost, so the order isn't certain.

Date checked: running game on Windows and the game files on 2026-12-30.
