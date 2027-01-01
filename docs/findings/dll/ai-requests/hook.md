# The hook on AI requests

Status: confirmed. In a running game on Windows, a hook in our DLL turned each AI's request to an agent into a notification, and a local game's round went on.

Which functions of the gameplay DLL carry an AI's request, why a request to an agent stops a local game's round, and the hook that lets the round go on. What happens to a request that waits is in [waiting.md](waiting.md). How the DLL loads is in [loading.md](../loading.md).

## Questions

None open.

## What we know now

The offsets are from the start of `GameCore_XP2_FinalRelease.dll` in Civ VI 1.0.12.74. Each function was found by the text it writes to `DiplomacyManager.csv`.

### The request

- **One function takes the requests of the AIs.** It is at `0x187660`, and it writes "Requesting Session (B)". Over three rounds of the turn 96 save, the hook logged 17 calls, and the game's log had 17 rows. All matched, in the same order. Confirmed on Windows, 2026-12-23.
- **Requests between two AIs come through it too.** The function writes "Requesting session between two AIs!" for them, and drops them. From game files, and confirmed in the same rounds.
- **Another function writes "Requesting Session (A)".** It is at `0x1878d0`. No such row came in the three rounds. From game files.
- **It takes one statement.** These fields matched the game's log. Confirmed on Windows, 2026-12-23.

| Offset | Field |
| --- | --- |
| `0x08` | The statement's type, as a hash of its name |
| `0x10` | The initiator, or -1 |
| `0x14` | The sender |
| `0x18` | The receiver |

- **The hash is a CRC-32 with its final inversion undone.** For `MAKE_DEAL` it is `0x84e9dc8a`.

### Why the round stops

From game files, 2026-12-23. Two parts of the code stop the round. Both ask the function at `0x1657e0` whether the game mode is anything but `SINGLEPLAYER`, and a local game is `SINGLEPLAYER`. That function has 24 callers.

**The statement.** The function at `0x187020` handles a statement once its session is open. It writes "Processing Statement", then does one of these:

- **The sender or the receiver is the local player.** It goes on to show the statement.
- **Neither is, and the check is true.** It writes "Not for local adding to notification", sends the notification, writes "Notification sent; closing session", and closes the session.
- **Neither is, and the check is false.** It deletes the statement and returns. It sends no notification, and it doesn't close the session.

The check is the call at `0x18705e`. A hosted game wrote both notification lines, as [human-seat-requests.md](../../actions/diplomacy/human-seat-requests.md#what-we-know-now) shows. In a local game, the session stayed open and [the round stopped](../../actions/diplomacy/local-game-wars.md#ai-requests-while-the-ais-play).

**The turn's end.** While a player has an open session or a pending deal, the game ends its turn only if the check is true. An AI's deal stays pending after its session closes, so the notification alone doesn't free the round. Three calls ask the check there:

| Call | What it holds |
| --- | --- |
| `0x49cbc` | The end of an AI's turn |
| `0x5c861` | The end of any player's turn |
| `0x4b74f` | The start of the next game turn |

### A hook that lets the round go on

Confirmed on Windows, 2026-12-23. The hook is on the function at `0x1657e0`. It reads the return address to tell the callers apart, and changes the answer for those four calls only.

- **The statement call always gets true.** Each request to an agent became a `NOTIFICATION_DIPLOMACY_SESSION` in that agent's list, and its session closed.
- **That alone doesn't free a deal.** With only this call changed, two embassy requests to player 1 let the round go on. Player 3's deal to player 2 stopped it, with `HasPendingDeal` true and player 3's turn active.
- **The turn end calls get true unless the local player has an open session.** Player 3's deal then stayed pending, and the round went on. The hook asks the game's own function at `0x186070` about the local player.

  That function takes a player and a number, and 2 means a statement from either side. The function at `0x305dc0` returns the game's players, with the local player's ID at `0x2da8`.
- **Your own requests still open and hold the round.** Player 6's deal to you stayed on the screen for 20 s with player 6's turn active. The round went on after the answer.
- **An unanswered deal doesn't hold the agent's turn.** Player 2 ended four turns with player 3's deal pending.
- **The notifications wait.** After five rounds, all eight were still in the agents' lists.
- **A request on the agent's own turn opens as before.** Player 10's troop warning to player 1 on turn 100 opened a session, and player 1 answered it.

## Method

1. In the real DLL, find the text in `.rdata`, then each `lea` instruction in `.text` that loads its address. Look up the function in `.pdata`, and follow a chained entry to its parent. List the calls to it.
2. Build the DLL as [loading.md](../loading.md#method) says, with [MinHook 1.3.4](https://github.com/TsudaKageyu/minhook/tree/c3fcafdc10146beb5919319d0683e44e3c30d537), commit `c3fcafd`. After the real DLL loads, compare the function's first 256 bytes with the ones in the file, then hook it.
3. In the hook, copy the statement's first 64 bytes before the call, because the game deletes some statements in it. Log them after the call.
4. Put the DLL in a copy of the core mod in the user mods folder, in place of its link. Load the turn 96 save in [switch-stalls.md](../../lua/computer-slots/switch-stalls.md#method), and play three rounds.
5. For the fix, hook the function at `0x1657e0` too, and compare `_ReturnAddress()` with the address after each of the four calls. Compare the bytes of each function the hook reads or calls.
6. Load the turn 96 save with players 0 to 2 as human players, as [local-game-wars.md](../../actions/diplomacy/local-game-wars.md#method) says. After the switch back to player 0, set the slots of players 1 and 2 to `SS_TAKEN` again. Without that, player 2 is a computer player, and player 3 sends it no deal.
7. Play five rounds with a script that ends each turn and closes only player 0's sessions. Then load the save again, and leave player 6's deal to player 0 open for 20 s.
8. To check the request hook, compare each logged call with the "Requesting Session (B)" rows of `DiplomacyManager.csv`, in order. Exit to the main menu, start another game, and play two turns.

9. For the DLL that the repo built, check out [commit `d66b468`](https://github.com/CameronBourque/frozen-lion-sentient-systems/tree/d66b4684/packages/agents/dll), run `npm run build:dll`, and make a copy of the core mod again. Add both DLLs to it, and the SQL that names ours with the core mod's ID, because the turn 96 save doesn't have the agent players mod.

   Load the save and set the seats. Then call `DiplomacyManager.SendAction(-1, -1, 7332, {})` in `SentientSystemsCore_UI`, and play five rounds. Load it again without the call, and once more with it.
10. For the hooks out, change one hash in a copy of `src/local-game.cpp`, and put that build in the copy of the core mod. Make the call, and call `SentientSystems_Denounce` for players 1 and 2.

    Load it again without setting the seats, and end two turns. Then restart the game with the DLL gone, and repeat the denouncements.

## Results

The DLL that the repo built, in three loads of the turn 96 save, with players 0 to 2 as human players, 2026-12-31:

| Load | Result |
| --- | --- |
| Hooks on | Five rounds went on, with no stop. Of 10 requests to the agents, eight became notifications, and one opened on player 1's own turn. The game refused one, because a session was open |
| Hooks not asked for | The round stopped at player 3's deal to player 2, with player 3's turn active |
| Hooks on, and player 6's deal to you left open for 64 s | Player 6's turn stayed active, and the round went on after the answer |

With the hooks out, in two more loads of that save, 2026-12-31. In both, the diplomacy hooks were on, and type 7332 gave false:

| Local game DLL | Log | Result |
| --- | --- | --- |
| One wrong hash, at `0x653280` | "Hooked nothing", with the offset and the hash that it found | Denouncements from player 1 to 5, and from 2 to 1 and 6, went out within a second. With player 0 as the only human player, turns 96 and 97 ended |
| File missing | Error 126, with the path | The same denouncements went out within a second |

The requests that became notifications over five rounds with the fix, with players 0 to 2 as human players:

| Turn | To player 1 | To player 2 |
| --- | --- | --- |
| 96 | Embassies from 6 and 10 | A deal from 3 |
| 97 | An embassy from 8 | A warning from 10 |
| 98 | None | None |
| 99 | A deal from 7 | None |
| 100 | A greeting from 9 | A warning from 5 |

A round took about 25 s with the script, and no crash dump was written. After an exit to the main menu, the DLL and its hooks loaded again.

The 17 requests of turns 96 to 98, with player 0 as the only human player:

| Turn | To player 0 | Between two AIs |
| --- | --- | --- |
| 96 | A spying warning from 9, deals from 6 and 10, a denouncement from 11 | None |
| 97 | A deal from 1 | 6 |
| 98 | None | 6 |

After an exit to the main menu, the DLL and its hook loaded again in a new game, which played to turn 3. No crash dump was written.

Date checked: running game on Windows and the game files on 2026-12-23, and the DLL that the repo built in a running game on 2026-12-31.
