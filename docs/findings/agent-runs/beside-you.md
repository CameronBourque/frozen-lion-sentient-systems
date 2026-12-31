# Two agents beside you

Status: open. In a hosted game with simultaneous turns, the next turn began 1.1 to 2.2 s after you ended yours last. When you ended first, you waited for the slower agent, 6.7 to 13.5 s. No order failed because something moved.

Two games of 10 turns, with you and two agents that a model played. A person played your seat in the first, and a script in the second. How the turns end in a hosted game is in [human-seats.md](../tuner/human-seats.md).

## Questions

1. How long do you wait late in a game? The agents' turns get longer, and [each switch pauses the game](../tuner/turns/late-turn-ends.md).
2. Why did `PlayerTurnActivated` fire for you during turn 10 of the first game, with no end turn before it? It didn't happen in the second.

## What we know now

You were player 0, and `gpt-6.2-sol` at low effort played players 1 and 2 through one bridge.

### A person and a test copy of the mod

Confirmed on Windows, 2026-12-27.

- **One bridge plays two agents.** It played both at once, over one tuner connection, and all 22 of their turns ended with an `end_turn` that worked.
- **Your wait after the end turn was short.** From your end turn to your next turn, it was 1.1 to 2.2 s. The switches to the agents and back took 0.3 to 0.7 s of it.
- **An agent's turn took 4.9 to 14.3 s on turns 2 to 10.** The slower agent of each turn took 13.0 s in the median. Your own turns took 13.8 to 37.4 s.
- **One at a time, you would wait for both.** On turns 2 to 10, the two agents' turns add up to 17.8 s in the median, and 26.4 s at most.
- **No order failed because something moved.** One order of the agents' 74 failed, on turn 1: `The unit has no moves left.` On turn 11, your scouts were 2 tiles from a unit of each agent.
- **An agent's turn can begin again during its switch.** It happened to player 1 on turn 6, and to player 2 on turns 6 and 10. A second end turn went through within 0.05 s each time.
- **The game reported your turn as begun again once.** On turn 10, `PlayerTurnActivated` fired for you with `isFirstTime` false, 0.8 s after the last `end_turn` call. The log has no end of your turn before it, and you don't remember one. You ended the turn once, 6.8 s later.
- **The camera jumps distracted you.** At each end turn, the screen went to each agent's view and back. It was the only interruption you named. The copy had none of [the fixes that keep your view](../tuner/your-screen-switch.md#the-fixes).
- **Every seat was human on turn 11.** No wars began, and no AI opened a leader screen.

The copy of the core mod showed three more facts in scripted rounds on 2026-12-26:

- **A gameplay script of the core mod's own can switch the seat.** `PlayerManager.SetLocalPlayerAndObserver` worked from a script added with `AddGameplayScripts`, with no call from the tuner.
- **An order can finish during the switch.** An agent's move just before its end turn made your turn active again while the agent was the local player. The round stopped until your turn was ended again after the switch back.
- **A line printed inside an action breaks its reply.** The bridge read the copy's log line as part of the `end_turn` result, and the action failed. The line has to wait until the call returns.

### A game from the lobby

The installed mods and the bridge, with a script in your seat. The script founded your city, and gave no order after that but the end turns. Confirmed on Windows, 2026-12-29.

- **Each agent played each of the 10 turns once.** All 20 turns ended with an `end_turn` that worked. One order of the agents' 65 failed, on turn 1: `The unit has no moves left.`
- **When you end first, you wait for the slower agent.** You ended 5 turns 1.0 to 1.7 s after they began. The next turn came 6.7 to 13.5 s later, 10.3 s in the median, and 1.0 to 1.5 s after the last agent's end turn.
- **When you end last, the wait is short.** On the other 5 turns, it was 1.2 to 1.8 s. The switches to the agents and back took 0.4 to 0.8 s of each round.
- **The mod kept your ended turn ended.** The agents' orders began it again 16 times on those 5 turns. The mod ended it each time, 0.05 s later, and you never had to end it twice.
- **A lost connection cost nothing.** The bridge's connection dropped on turn 4 while both agents played, and was back 0.6 s later. Both went on with the same turn, and the bridge skipped the signals that the resync repeated.
- **A load restarts the agents' turns.** Your autosave of turn 7 was loaded from inside the game while both agents played it. The bridge cancelled both turns, and the game was ready 15 s later. Both agents then played turn 7 from its start.
- **The metrics have one line for each player each turn.** Turn 7's lines are in the file from before the load. The loaded turn wrote no second set. The bridge now [writes one after each load](../../design/evaluation/metrics-line.md#turns-and-failures).
- **The report counts each agent's calls.** It counted 44 model calls for player 1 and 37 for player 2, which add up to the log's 81. Each log record about an agent named its `player`.

## Method

### The first game

1. Copy the core mod, with these changes:

   - A player is an agent when `PlayerConfigurations[id]:GetValue("SSP_AGENT")` is true, not when it is human.
   - `requestedTurn` holds one turn for each player.
   - An agent's end turn is saved. When your turn and every agent's are done, the mod switches to each agent, ends its turn, and switches back.
   - When your turn becomes active again within 1.5 s of an agent's order, or during a switch, the mod ends it again.
   - Each step prints a line with the time to `Lua.log`, outside the calls from the bridge.

2. Turn off the mods that bring a DLL, and restart the game.
3. Host a game as [human-seats.md](../tuner/human-seats.md#method) says. Set `SSP_AGENT` for players 1 and 2 before the host, and set `TURN_TIMER_TYPE` to `TURNTIMER_NONE`.
4. In `GameCore_Tuner`, give player 0 a scout 4 tiles from each agent's settler with `UnitManager.InitUnit`.
5. Start the bridge, and start a run with a limit of 22 turns for the session.
6. Play 10 turns. Then read the times from `Lua.log`, and the failed actions from the bridge's log.

### The second game

1. Open the lobby, and set the map, the seeds, the turn style, and two agents from its Lua state. Start the game with `LuaEvents.SentientSystemsAgents_HostGame()`, as **Start Game** does.
2. Start the bridge with a preloaded script that keeps its tuner client. The game takes [one client](../tuner/protocol.md) at a time, so the test's Lua has to share the bridge's connection.
3. In `SentientSystemsCore_UI`, note the time of each turn event in a table, and print it only in a call of the test's own.
4. End your turn with `UI.RequestAction` in the `ActionPanel` state, about 1.5 s into turns 3, 5, 6, 8, and 10, and after both agents on the others.
5. On turn 4, destroy the client's socket while the agents play. On turn 7, call `LuaEvents.SentientSystemsAgents_LoadGame` with that turn's autosave, as the pause menu does.
6. Run `npm run evaluate` on the game's log files.

A mod with a DLL of its own, DeDesync, was on.

## Results

Both games were on a tiny Pangaea map with map seed 12345 and game seed 67890. Each time is in seconds. The columns for when each player was done count from the start of the turn.

The first game:

| Turn | Player 1 done | Player 2 done | You done | Your end turn to the next turn |
| --- | --- | --- | --- | --- |
| 1 | 35.1 | 31.9 | 170.2 | 1.1 |
| 2 | 6.7 | 14.3 | 15.6 | 1.2 |
| 3 | 6.5 | 7.4 | 19.6 | 1.2 |
| 4 | 12.5 | 5.2 | 13.8 | 1.2 |
| 5 | 9.9 | 5.0 | 17.0 | 1.6 |
| 6 | 13.1 | 11.8 | 34.2 | 1.7 |
| 7 | 13.5 | 9.9 | 14.5 | 1.7 |
| 8 | 7.2 | 8.3 | 37.4 | 1.6 |
| 9 | 13.0 | 4.9 | 29.5 | 1.7 |
| 10 | 13.2 | 13.2 | 20.8 | 2.2 |

Turn 1 includes the start of the bridge and of the run. The agents' 22 turns, up to their turn 11, took 90 model calls and 1,602,608 tokens, most of them read from the cache.

The second game, with the row for turn 7 after the load. The agents' times, and the start of turn 11, come from the bridge's log:

| Turn | Player 1 done | Player 2 done | You ended | Your end turn to the next turn | Your turn begun again |
| --- | --- | --- | --- | --- | --- |
| 1 | 19.5 | 18.4 | 19.8 | 1.3 | 0 |
| 2 | 4.5 | 13.1 | 13.2 | 1.2 | 0 |
| 3 | 4.1 | 8.0 | 1.4 | 7.6 | 2 |
| 4 | 8.8 | 9.7 | 9.8 | 1.2 | 0 |
| 5 | 11.1 | 2.3 | 1.6 | 10.7 | 2 |
| 6 | 12.6 | 13.9 | 1.7 | 13.5 | 6 |
| 7 | 8.1 | 9.2 | 9.3 | 1.8 | 0 |
| 8 | 6.6 | 5.1 | 1.5 | 6.7 | 3 |
| 9 | 19.9 | 23.4 | 23.8 | 1.7 | 0 |
| 10 | 9.7 | 9.9 | 1.0 | 10.3 | 3 |

The 20 turns and the 2 that the load cancelled took 81 model calls and 1,420,081 tokens, 82% of them read from the cache.

Date checked: running game on Windows on 2026-12-27, and the second game on 2026-12-29.
