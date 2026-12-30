# Denouncements

Status: confirmed. In a running game with Gathering Storm, `DiplomacyManager.SendAction` denounced a player with no session, when the local player was the sender or the target. For any other target, the game's DLL drops the call. With that one check skipped in memory, it worked for every target.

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
- **`TestAction` doesn't help.** It returned false for denouncements that the game allowed and that then worked.
- **You aren't told.** When an agent denounced you, no notification came up. `DiplomacySummary.csv` logged it.
- **At a switch, it works for every target.** With agent 2 as the local player, it denounced two AIs, and the leader screen stayed hidden. A `DENOUNCE` session there left that screen open.

### Why the game drops it

The function at `0x180187D30` in `GameCore_XP2_FinalRelease.dll` sends every diplomacy action. For a human sender, it sends the action in these cases only:

- The sender is the local player.
- The target is human, and is the local player.
- `GAME_MODE` in the game's setup is `HOTSEAT` or `PLAYBYCLOUD`.

An action between two AIs is carried out at once, with no send.

- **Skipping the check is enough.** With the two jumps at `0x180187DEF` and `0x180187E4B` replaced in the running game's memory, agents denounced two AIs and another agent in about 70 ms each. The game sent and handled each action itself.
- **Lua can't pass the check.** `GameConfiguration.SetGameMode` in the UI state changes a copy that the gameplay DLL doesn't read, even when held for 1 s. `SetSlotStatus` didn't make the agent an AI there either. The gameplay state can only read both.
- **No other call denounces.** `PlayerOperations` has none, and neither has the gameplay state's diplomacy object. Confirmed in the lists of both states.

## Method

1. Load a save with agents in human seats, as [human-seat-saves.md](../../tuner/human-seat-saves.md#method) says. Each agent must have met its targets, be at peace with them, and have no deal that waits between them.
2. In `SentientSystemsCore_UI`, send the call from an agent to you, to an AI, and to another agent. After 2 s, read `GetDenounceTurn`, `GetGrievancesAgainst`, `FindOpenSessionID`, your notifications, and whether `/InGame/DiplomacyActionView` is hidden.
3. Read the lines of `DENOUNCE` in `DiplomacyManager.csv`. A call that went out has "Sending Action" and "Processing Action".
4. For the switch, call `PlayerManager.SetLocalPlayerAndObserver` with the agent in `GameCore_Tuner`. Set the slots of the other human players back to `SS_TAKEN`, send the call, and switch back.
5. For the check, find the function in the DLL through the text "Sending Action", and disassemble it with `dumpbin`. In the running game, check the bytes at both jumps, replace them with `nop`, repeat step 2, and put the bytes back.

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

Date checked: 2026-12-30.
