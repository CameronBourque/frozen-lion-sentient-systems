# Denouncements

Status: confirmed. In a running game with Gathering Storm, `DiplomacyManager.SendAction` denounced a player with no session, when the local player was the sender or the target.

For any other target, the game's DLL drops the call. With that one check skipped, by a change in memory or by our DLL's hooks, it worked for every target.

How an agent in a human seat can denounce a player with no session and no switch, and what stops it. The wars that need a denouncement are in [kinds-of-war.md](kinds-of-war.md).

## Questions

1. Does `SendAction` work for an agent in a local game?
2. Do the other actions of `DiplomacyActionTypes`, such as `DECLARE_FRIEND`, `ALLY`, and `SET_EMBASSY`, go out the same way, and do they ask the other player first?

## What we know now

Players 0, 1, and 2 were human, and you were player 0, with your turn active. Confirmed on Windows, 2026-12-30, except where a line says otherwise.

### The call

In a UI state, player `a` denounces player `b`:

```lua
DiplomacyManager.SendAction(a, b, DiplomacyActionTypes.DENOUNCE, {})
```

- **It works when `a` or `b` is the local player.** Agents denounced you while you were the local player. It took about 70 ms, opened no session or leader screen, and left your turn active.
- **It cost the usual 25 grievances.** The denouncement counts for wars as any other does. A formal war then asked for the 5 turns of waiting.
- **For any other target, nothing happens.** An agent's denouncement of an AI or of another agent returned true, and `DiplomacyManager.csv` had no line for it.
- **It checks no rules.** A second denouncement of the same player on the same turn added 25 grievances again. `IsDiplomaticActionValid("DIPLOACTION_DENOUNCE", b, true)` was false for it, with no reason.
- **The game refuses it with no reason.** `IsDiplomaticActionValid` was false with no reason in a war, between friends, and while a denouncement from either side counted. So the other side can't answer with one of its own.
- **A city-state can be denounced.** The check allowed it, also in a war, and the call cost 25 grievances. The leader screen never offers it.
- **`TestAction` doesn't help.** It returned false for denouncements that the game allowed and that then worked.
- **You aren't told.** When an agent denounced you, no notification came up. The mod can [send its own](denouncement-notices.md). `DiplomacySummary.csv` logged it.
- **At a switch, it works for every target.** With agent 2 as the local player, it denounced two AIs, and the leader screen stayed hidden. A `DENOUNCE` session there left that screen open.

### Game speed

- **The wait for wars doesn't change with the speed.** After a denouncement on turn 1, the game refused a formal war on turns 2 to 5 and allowed it on turn 6, on Marathon and on Online speed. On Standard, its reason named 5 turns too.
- **The time that a denouncement lasts does.** `GetDenounceTimeLimit` returned 60 on Marathon, 30 on Standard, and 20 on Online.

`DenouncementTurnsRequired` in `DiplomaticActions` sets the wait, so a mod can change it.

### Why the game drops it

The function at `0x180187D30` in `GameCore_XP2_FinalRelease.dll` sends every diplomacy action. For a human sender, it sends the action in these cases only:

- The sender is the local player.
- The target is human, and is the local player.
- `GAME_MODE` in the game's setup is `HOTSEAT` or `PLAYBYCLOUD`.

An action between two AIs is carried out at once, with no send.

The function at `0x1801659F0` makes the check on `GAME_MODE`. It has two callers, and both are in this function. From game files, 2026-12-31.

- **Skipping the check is enough.** With the two jumps at `0x180187DEF` and `0x180187E4B` replaced in the running game's memory, agents denounced two AIs and another agent in about 70 ms each. The game sent and handled each action itself.
- **`SetGameMode` alone doesn't pass the check.** In the UI state, it changes a copy that the gameplay DLL doesn't read, even when held for 1 s. [A broadcast](../../tuner/local-game-mode.md) sends the mode on, which wasn't tried here. `SetSlotStatus` didn't make the agent an AI there either. The gameplay state can only read both.
- **No other call denounces.** `PlayerOperations` has none, and neither has the gameplay state's diplomacy object. Confirmed in the lists of both states.

### The send function

From game files, except where a line says otherwise, 2026-12-31.

- **`SendAction` goes through `0x180187ED0`.** Its arguments are the sender, the target, the action's type, and the table. It makes the action, and calls `0x180187D30` with it.
- **One other function goes through it,** at `0x180596530`. It passes the same arguments on. What calls it wasn't found.
- **A type that doesn't exist returns false.** The function looks up the type first, and returns before it uses either player. In a running game, a call with type 7332 and player -1 on both sides returned false.
- **An AI's own denouncement never reaches the `GAME_MODE` check.** `0x180187D30` asks it only when the sender is human. An action from an AI has its own branches.

### With hooks on both functions

One hook on `0x180187ED0` notes that a denouncement is being sent, and one on `0x1801659F0` answers true only then. Confirmed in new games on turn 1, 2026-12-31:

- **An agent denounced an AI, another agent, and you, all during your turn.** Each took under 50 ms and cost 25 grievances. No leader screen opened, and your turn stayed active.
- **It works in a local game too.** The agents' seats were human, and `DiplomacyManager.csv` had "Sending Action" for each denouncement. `Players[id]:IsHuman()` was still false for them in the UI state, and true in `GameCore_Tuner`.
- **It works beside DeDesync.** Our DLL loaded DeDesync's, and then added its hooks.
- **The hook can tell Lua that it is on.** It answers true to type 7331, which the game doesn't have.

### With the hooks off

- **One wrong hash turns off both hooks.** The log named the function and the hash that it found, and type 7331 gave false.
- **Beside Civ6 Performance (Full), our DLL doesn't load.** Civ6DllLoader found that mod's two plugins and ignored the row.
- **The denounce tool then holds.** The denouncements of the AI and the other agent went out after your turn ended, each while its agent was the local player. The one of you still went out at once.

## Method

1. Load a save with agents in human seats, as [human-seat-saves.md](../../tuner/human-seat-saves.md#method) says. Each agent must have met its targets, be at peace with them, and have no deal that waits between them.
2. In `SentientSystemsCore_UI`, send the call from an agent to you, to an AI, and to another agent. After 2 s, read `GetDenounceTurn`, `GetGrievancesAgainst`, `FindOpenSessionID`, your notifications, and whether `/InGame/DiplomacyActionView` is hidden.
3. Read the lines of `DENOUNCE` in `DiplomacyManager.csv`. A call that went out has "Sending Action" and "Processing Action".
4. For the switch, call `PlayerManager.SetLocalPlayerAndObserver` with the agent in `GameCore_Tuner`. Set the slots of the other human players back to `SS_TAKEN`, send the call, and switch back.
5. For the game speed, host a new game with `GameConfiguration.SetGameSpeedType`, let you and an AI meet, and denounce it on turn 1. End each turn, and read the check for a formal war.
6. For the check, find the function in the DLL through the text "Sending Action", and disassemble it with `dumpbin`. In the running game, check the bytes at both jumps, replace them with `nop`, repeat step 2, and put the bytes back.
7. For the hooks, build the DLL with `npm run build:dll` and host a new game with two agents. Let everyone meet with `SetHasMet` in `GameCore_Tuner`, and call `SentientSystems_Denounce` in `SentientSystemsCore_UI` for each target.

	Do the same in a [local game](../../tuner/local-human-seats.md#method), beside DeDesync, and beside Civ6 Performance (Full), with a restart after each change to the mods.
8. To turn the hooks off, change one hash in `src/diplomacy.cpp`, and build. The game keeps the DLL locked until it closes.

	Call `SentientSystems_EndTurn` with `true` for each agent, and end your turn. Read `GetDenounceTurn` and the local player on each `GameCoreEventPublishComplete`.
9. For the send function, find the code that registers the name `SendAction` for Lua, and follow its calls to `0x180187D30`. List every direct call and jump to `0x180187ED0`, and every direct call to `0x1801659F0`.

## Results

Turn 97, with you as player 0. The time is from the call to the UI state seeing the denouncement:

| From and to | Local player | Check skipped | Result | Time |
| --- | --- | --- | --- | --- |
| 2 to you | 0 | No | Denounced | 69 ms |
| 1 to you | 0 | No | Denounced | 69 ms |
| You to AI 3 | 0 | No | Denounced | 69 ms |
| 2 to AI 3 | 0 | No | Nothing | |
| 1 to AI 4 | 0 | No | Nothing | |
| 2 to agent 1 | 0 | No | Nothing | |
| 2 to AI 8 | 2 | No | Denounced | 256 ms |
| 2 to AI 11 | 2 | No | Denounced | 69 ms |
| 2 to AI 3 | 0 | Yes | Denounced | 69 ms |
| 1 to AI 4 | 0 | Yes | Denounced | 70 ms |
| 2 to agent 1 | 0 | Yes | Denounced | 70 ms |

Turn 1 of new games, with the DLL and you as the local player. A held denouncement has the player at the seat when it went out:

| Game | Hooks | 1 to AI 3 | 2 to agent 1 | 2 to you |
| --- | --- | --- | --- | --- |
| Hosted | On | 33 ms | 32 ms | 32 ms |
| Hosted, right after the first | On | 49 ms | 49 ms | 49 ms |
| Local | On | 33 ms | 33 ms | 32 ms |
| Hosted, beside DeDesync | On | 33 ms | 32 ms | 32 ms |
| Hosted, with one wrong hash | Off | Held, 1 | Held, 2 | 33 ms |
| Hosted, beside Civ6 Performance (Full) | Off | Held, 1 | Held, 2 | 33 ms |

Date checked: running game on 2026-12-30, and the send function in the game files and the hooks in a running game on 2026-12-31.
