# An agent's reads outside the local seat

Status: open. While player 0 was the local player, an agent's state, choices, and other reads matched those of the same agent as the local player, except the `continents` list. The agent's events haven't been compared.

What the core mod reads for an agent in a human seat while you're the local player. Which orders act for the agent then is in [human-seats.md](human-seats.md#what-we-know-now).

## Questions

1. Which of the events that the core mod notes for an agent don't fire while you're the local player?

## What we know now

Players 0, 1, and 2 were human. Confirmed on Windows, 2026-12-22, except where a bullet says otherwise.

- **The state and the choices match.** For players 1 and 2, `SentientSystems_GetState` and `SentientSystems_GetChoices` returned the same JSON with player 0 as the local player and with the agent as it, except `continents`. That includes the tiles, rivals, units that need orders, and blockers.
- **The `continents` list is the local player's.** The cause is in [continents.md](../state/continents.md#the-state).
- **The trees and the per-city reads match.** So did the tech, civic, and governor trees, the tiles for each district and wonder, each city's trade routes, and each great work's moves.
- **The blockers of a new turn are there with no switch.** Player 1 and player 2 each completed a tech as turn 97 began. With player 0 as the local player and no switch since the turn began, each had the research blocker.
- **A choice clears its blocker with no switch.** The civic blocker of player 1 was gone 1.5 s after `SentientSystems_SetCivic`, and the research blockers of players 1 and 2 were gone 1.5 s after `SentientSystems_SetResearch`.
- **A tech that the tuner completes in the middle of a turn adds its blocker late, for any player.** The research blocker was still missing 15 s after player 2's tech, and 3 s after player 0's, who was the local player. A switch to an agent added it for both.
- **A switch during the turn clears an agent's envoy blocker.** Players 1 and 2 each had 1 envoy to send. `ENDTURN_BLOCKING_GIVE_INFLUENCE_TOKEN` was gone after the switch to each, and `GetTokensToGive()` still returned 1. What clears it wasn't checked.

## Method

1. Load a save with agents in human seats, as [human-seat-saves.md](human-seat-saves.md#method) says.
2. With player 0 as the local player, read an agent's state, choices, and trees twice. Two equal reads show that nothing changes by itself.
3. Switch to the agent with the one-call switch in [human-seats.md](human-seats.md#method). Wait 5 s after `Game.GetLocalPlayer()` returns the agent, and read them twice again. Switch back, and read them once more. Compare the JSON.
4. Do the same with `SentientSystems_GetPlacement` for each district and wonder that a city can build, `SentientSystems_GetCityRoutes` for each city, and `SentientSystems_GetGreatWorkMoves` for each great work.
5. For a new turn's blockers, set each agent's research to 1 below its cost with `ChangeCurrentResearchProgress` in `GameCore_Tuner`. End the turn with the chain in [human-seats.md](human-seats.md#method), and call `SentientSystems_GetBlockerState` for each agent before any other switch.
6. For a blocker in the middle of a turn, complete the research of an agent and of player 0 the same way, and read their blockers before and after a switch.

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

Date checked: running game on Windows on 2026-12-22.
