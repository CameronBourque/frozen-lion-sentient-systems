# Agents' turn ends late in a game

Status: open. On turns 96 to 110 of a game with 12 civs, ending the agents' turns took about 14 s a round for two agents and 23 s for four. No round stalled for minutes or lost a seat. One round waited until the test ended an agent's turn again.

How long the agents' turn ends pause a late game, and what can hold a round. How the turns end is in [human-seats.md](human-seats.md#method).

## Questions

1. Does the last handler in the [chain](human-seats.md#method) free a round when an agent's turn begins again after its end? The test freed that round by hand, and no later round needed the handler.
2. Why does an agent's turn begin again after a switch late in a game?

## What we know now

Confirmed on Windows, 2026-12-22:

- **Each switch takes 3.8 to 5.5 s.** A round has one switch for each agent and one back to player 0. For two agents, a round's switches grew from 14.0 s on turn 96 to 14.7 s on turn 109.
- **The switches cause the pause.** With players 1 and 2 as computer players and no switch, no status request took more than 1 s, and a round took about 14 s. With two agents it took about 28 s, and with four about 37 s.
- **An agent's turn can begin again after the switch to it.** The end turn sent before that is lost, and the round waits for the agent. A second end turn, sent when the turn begins again, worked each of the four times it was needed.
- **An agent's turn can also begin again after it ended.** On turn 110, player 2's turn did, while the chain switched back to player 0. The round waited until the test switched to player 2 and ended its turn again. Every seat was human on turn 111.
- **The native AI left the seats alone.** Cities with nothing to build stayed idle. At most 2 units of an agent other than traders moved with no queued move in a round, and what moved them wasn't checked. As a computer player, player 1 moved 7 to 12 such units a round and had no idle city.
- **A forced end turn doesn't skip every choice.** With `REASON = "UserForced"`, it went through with a city's production not chosen. With `ENDTURN_BLOCKING_SPY_CHOOSE_ESCAPE_ROUTE`, player 0's turn didn't end.
- **An agent whose turn isn't active holds the chain.** In one game, player 3 was made human after the native AI had played its turn 96. The chain waited about 22 s for its next turn, and the native AI played player 0's turn 97 and some of the agents'.
- **The switches didn't widen the city banners.** The `CityBannerManager` state had 23 controls wider than the screen after a load with no switch, and 23 after the two-agent rounds. The widest was 14,175 pixels both times.

## Method

1. Load the turn 96 save in [switch-stalls.md](../lua/computer-slots/switch-stalls.md#method) as [human-seat-saves.md](human-seat-saves.md#method) says. Before its first launch, set the slot of each agent to `SS_TAKEN`. For the rounds with no switch, leave them at `SS_COMPUTER`.
2. Check that each seat's `IsHuman()` and `IsTurnActive()` are true.
3. Add the chain in [human-seats.md](human-seats.md#method), with a print of the time in each handler.
4. End player 0's turn from `InGame` 4 s after it starts. Send a status request every 2 s, and close the open diplomacy sessions in it.
5. At each turn start, print each seat's `IsHuman()`, its cities with no production, and its units' plots and queued moves.
6. In `CityBannerManager`, walk the children of each control in `Controls`, and count those wider than the screen.

## Results

A status request that took more than 1 s marks a pause. None timed out after 10 s.

| Game | Turns | Switches in total | Round | Longest status requests |
| --- | --- | --- | --- | --- |
| No switch | 96 to 99 | None | 21.7 s, then 13.5 to 14.2 s | Under 1 s |
| Two agents | 96 to 109 | 13.8 to 14.7 s | 25.5 to 33.9 s | 2.6 to 4.2 s |
| Four agents | 96 to 100 | 23.0 to 23.9 s | 34.2 to 41.6 s | 2.6 to 3.6 s |

The first round of each game was the longest. A round is the time from player 0's end turn to its next turn.

The turns that began again:

| Game | Turn | Player | When | Result |
| --- | --- | --- | --- | --- |
| Two agents, an earlier load | 96 | 2 | After the switch to it | Ended by hand |
| Two agents | 96 and 102 | 2 | After the switch to it | Ended by the second end turn |
| Two agents | 110 | 2 | After it ended | Ended by hand |
| Four agents | 96 | 2 and 3 | After the switch to each | Ended by the second end turn |

The earlier load ran turns 96 to 100 with two agents, and its rounds took as long.

Date checked: running game on Windows on 2026-12-22.
