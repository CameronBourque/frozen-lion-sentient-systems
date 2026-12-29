# Agents' turn ends late in a game

Status: open. On turns 96 to 110 of a game with 12 civs, ending the agents' turns took about 14 s a round for two agents and 23 s for four, in a hosted game and in a local one. No round stalled for minutes or lost a seat.

How long the agents' turn ends pause a late game, and what can hold a round. How the turns end is in [human-seats.md](human-seats.md#method).

## Questions

1. Does the last handler in the [chain](human-seats.md#method) free a round when an agent's turn begins again after its end? The test freed that round by hand, and no later round needed the handler.
2. Why does an agent's turn begin again after a switch late in a game?
3. Does the World Congress cause the [second round](#in-a-local-game) of a game turn, and does an agent have to act in it?

## What we know now

### In a hosted game

Confirmed on Windows, 2026-12-22. One round waited until the test ended an agent's turn again.

- **Each switch takes 3.8 to 5.5 s.** A round has one switch for each agent and one back to player 0. For two agents, a round's switches grew from 14.0 s on turn 96 to 14.7 s on turn 109.
- **The switches cause the pause.** With players 1 and 2 as computer players and no switch, no status request took more than 1 s, and a round took about 14 s. With two agents it took about 28 s, and with four about 37 s.
- **An agent's turn can begin again after the switch to it.** The end turn sent before that is lost, and the round waits for the agent. A second end turn, sent when the turn begins again, worked each of the four times it was needed.
- **An agent's turn can also begin again after it ended.** On turn 110, player 2's turn did, while the chain switched back to player 0. The round waited until the test switched to player 2 and ended its turn again. Every seat was human on turn 111.
- **The native AI left the seats alone.** Cities with nothing to build stayed idle. At most 2 units of an agent other than traders moved with no queued move in a round, and what moved them wasn't checked. As a computer player, player 1 moved 7 to 12 such units a round and had no idle city.
- **A forced end turn doesn't skip every choice.** With `REASON = "UserForced"`, it went through with a city's production not chosen. With `ENDTURN_BLOCKING_SPY_CHOOSE_ESCAPE_ROUTE`, player 0's turn didn't end.
- **An agent whose turn isn't active holds the chain.** In one game, player 3 was made human after the native AI had played its turn 96. The chain waited about 22 s for its next turn, and the native AI played player 0's turn 97 and some of the agents'.
- **The switches didn't widen the city banners.** The `CityBannerManager` state had 23 controls wider than the screen after a load with no switch, and 23 after the two-agent rounds. The widest was 14,175 pixels both times.

### In a local game

Confirmed on Windows, 2026-12-23, with our DLL and its hooks on [AI requests](../dll/ai-requests/hook.md) and [deals](../dll/human-deals.md):

- **The pause is as long as in a hosted game.** For two agents, a round's switches took 13.7 to 15.1 s from turn 96 to turn 111. For four, they took 23.0 to 24.2 s from turn 96 to turn 100. Each switch took 3.8 to 4.6 s.
- **With DeDesync on, the first part of the pause was gone.** Each switch reached `LocalPlayerChanged` in 0.3 to 0.4 s in two games with that mod, over 34 switches. In a game with the same fixes and without it, in 3.9 to 4.5 s. The game still froze for up to 3 s after that.
- **The pause has two causes.** They're in [switch-pause.md](../lua/computer-slots/switch-pause.md). The two games with DeDesync are in [stall-cause.md](../lua/computer-slots/stall-cause.md#results).
- **The game is frozen for most of it.** No game event arrived for 4 to 6 s around each switch.
- **No round stalled for minutes.** No status request timed out. No person played these rounds either.
- **No seat was lost.** Every seat was human at each turn start from turn 97. The agents' cities went idle one by one, as nobody gave them production. At most one unit of an agent other than traders moved with no queued move in a counted round, and what moved it wasn't checked.
- **No AI request to an agent stopped a round.** The deals that the AIs sent to the agents stayed pending, and the rounds went on.
- **An agent's turn began again only after the switch to it.** A second end turn worked each of the four times. No agent's turn began again after it ended.
- **Turns 110 and 111 each had a second round.** Players 0, 1, and 2 each got a second turn with the same turn number, with the same switches. The World Congress [met on both turns](../actions/human-seat-choices.md#results) in the hosted game from this save. Whether it caused the second rounds wasn't checked.
- **An early close can hold a round.** On turn 108, the test closed player 10's deal to player 0 before the leader screen had opened. The screen stayed open and the round stopped, as [local-game-wars.md](../actions/diplomacy/local-game-wars.md#method) says. It went on once the test closed the screen.

## Method

### Hosted game

1. Load the turn 96 save in [switch-stalls.md](../lua/computer-slots/switch-stalls.md#method) as [human-seat-saves.md](human-seat-saves.md#method) says. Before its first launch, set the slot of each agent to `SS_TAKEN`. For the rounds with no switch, leave them at `SS_COMPUTER`.
2. Check that each seat's `IsHuman()` and `IsTurnActive()` are true.
3. Add the chain in [human-seats.md](human-seats.md#method), with a print of the time in each handler.
4. End player 0's turn from `InGame` 4 s after it starts. Send a status request every 2 s, and close the open diplomacy sessions in it.
5. At each turn start, print each seat's `IsHuman()`, its cities with no production, and its units' plots and queued moves.
6. In `CityBannerManager`, walk the children of each control in `Controls`, and count those wider than the screen.

### Local game

1. Install the DLL of [human-deals.md](../dll/human-deals.md#method). Load the same save with `SERVER_TYPE_NONE`, and set the agents' seats on player 0's turn, as [local-human-seats.md](local-human-seats.md#method) says.
2. Replace `Game.GetLocalPlayer` in the diplomacy views with the version from [between-human-seats.md](../actions/diplomacy/between-human-seats.md#method).
3. In `SentientSystemsCore_UI`, end the agents' turns from events. An agent's turn starts only when the turn before it ends, so the chain of the hosted game doesn't fit:
	- On an agent's `Events.PlayerTurnActivated`, switch to it with the one-call switch in [human-seats.md](human-seats.md#method). If it already is the local player, end its turn.
	- On `Events.LocalPlayerChanged` to an agent whose turn is active, end its turn.
	- On the last agent's `Events.PlayerTurnDeactivated`, switch to player 0.
4. Print `Automation.GetTime()` in each handler. `os.clock()` counts whole seconds.
5. Send a status request every 2 s. End player 0's turn 4 s after it starts. Close a session of player 0 only on its fourth request, so that the leader screen has opened.
6. At each turn start, print the values of the hosted game's step 5.

## Results

### Hosted game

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

### Local game

The switches are timed from the first switch to `Events.LocalPlayerChanged` for player 0. A round includes the time that player 0's own AI requests waited for the test.

| Game | Turns | Switches in total | Round | Longest status requests |
| --- | --- | --- | --- | --- |
| Two agents | 96 to 111 | 13.7 to 15.1 s | 25.7 to 40.1 s | 2.9 to 4.7 s |
| Two agents, second rounds | 110 and 111 | 14.6 and 14.8 s | 23.2 and 18.5 s | 3.0 to 4.2 s |
| Four agents | 96 to 100 | 23.0 to 24.2 s | 34.7 to 54.1 s | 2.7 to 3.6 s |

Turn 108's round of 98.1 s is left out, because the test itself stopped it. The moved units were counted without queued moves from turn 103 with two agents, and from turn 96 with four.

The turns that began again after the switch were player 2's on turns 96 and 102 with two agents, and players 2 and 3's on turn 96 with four.

Date checked: running game on Windows on 2026-12-22 and 2026-12-23.
