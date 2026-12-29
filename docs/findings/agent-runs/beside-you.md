# Two agents beside you

Status: open. In 10 turns of a hosted game with simultaneous turns, the next turn began 1.1 to 2.2 s after you ended yours. No order failed because something moved. You ended every turn after both agents, so no wait for an agent was measured.

A person and two agents that a model played, from turn 1 to turn 10. How the turns end in a hosted game is in [human-seats.md](../tuner/human-seats.md).

## Questions

1. How long do you wait late in a game? The agents' turns get longer, and [each switch pauses the game](../tuner/turns/late-turn-ends.md).
2. How long do you wait when you end your turn first?
3. Why did `PlayerTurnActivated` fire for you during turn 10, with no end turn before it?

## What we know now

You were player 0, and `gpt-6.2-sol` at low effort played players 1 and 2 through one bridge. Confirmed on Windows, 2026-12-27.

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

## Method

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

## Results

A tiny Pangaea map with map seed 12345 and game seed 67890. Each time is in seconds. The first three columns count from the start of the turn:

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

Date checked: running game on Windows on 2026-12-27.
