# AI requests in the DLL

Status: open. In a running game on Windows, a hook in our DLL turned each AI's request to an agent into a notification, and a local game's round went on.

Leaving requests unanswered cost the agents nothing over 26 turns, but a newer request from the same AI replaces the older notification. An agent answering one later isn't tested yet.

Which functions of the gameplay DLL carry an AI's request, and what a hook on them can read and change. How the DLL loads is in [loading.md](loading.md). The [request hook test](../../roadmap/phase-4/request-hook-test.md) tests the rest.

## Questions

1. Can the agent open the notification on its own turn and answer the request, also after a reload?
2. What happens to a deal that is sent while the pair has an open session?
3. Does a settling, spying, or converting warning cost the agent anything while it waits? Only troop warnings and agenda warnings were tested.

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

The check is the call at `0x18705e`. A hosted game wrote both notification lines, as [human-seat-requests.md](../actions/diplomacy/human-seat-requests.md#what-we-know-now) shows. In a local game, the session stayed open and [the round stopped](../actions/diplomacy/local-game-wars.md#ai-requests-while-the-ais-play).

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
- **Your own requests still open and hold the round.** Player 6's deal to you stayed on the screen for 20 s with player 6's turn active. The round went on after the answer.
- **An unanswered deal doesn't hold the agent's turn.** Player 2 ended four turns with player 3's deal pending.
- **The notifications wait.** After five rounds, all eight were still in the agents' lists.
- **A request on the agent's own turn opens as before.** Player 10's troop warning to player 1 on turn 100 opened a session, and player 1 answered it.

### A request the game refuses

One session can be open for each pair of players. On turn 100, player 9 greeted player 1 and sent an agenda warning 2 ms later. The game refused the warning, and no notification came for it. Confirmed on Windows, 2026-12-23. The rest is from game files, on the same date.

- **The refusal isn't an answer.** The function at `0x187660` writes "Already has open session!", deletes the statement, and returns false. It sends no response in the player's name.
- **It doesn't depend on the hook.** The function makes this check for every request that involves a human player.
- **The AI sends a refused agenda comment again.** Player 9's warning came again on turn 101, and became a notification. That is confirmed in the running game.

  The functions at `0x2aee80` and `0x2aef60` send the agenda kudos and warnings. When one is refused, they add it to a list of the AI's. The function at `0x2a3d30` empties that list and sends each one again.
- **Other requests have no such list.** The calls at `0x307223`, `0x58c371`, and `0x944a60` don't read the result, so a request refused there isn't sent again.

### What a waiting request costs

Confirmed on Windows, 2026-12-23, over turns 96 to 121.

- **No opinion reason names an ignored request.** `DiplomacyModifiers.csv` logs each change with its reason. The changes toward the agents came from agendas, troops, denouncements, and the like.
- **One AI denounced an agent, for other reasons.** Player 3 denounced player 1 on turn 113. Its opinion was -20 for different governments, -6 for wonders, and -2 for first impressions.
- **A troop warning costs the same for you and an agent.** Each brought -2, "We had troops on their border", with the warning itself. Your warnings and player 1's were closed with no answer, and player 2's waited as notifications.
- **Ignoring it isn't a no.** The troops stayed for 13 turns or more after those warnings. No war, broken promise, or grievance followed for the agents. [A no to a troop warning declares war](../actions/diplomacy/ai-requests.md#promises), and it did here for you.
- **Most troop warnings don't wait.** They come at the start of the player's own turn. With the agent as the local player by then, they open as a session.

### What a notification keeps

Confirmed on Windows, 2026-12-23.

- **It survives a save and a reload.** All nine requests were still listed after a load on turn 102, and the three deals checked were still pending.
- **Each agent has one for each AI.** A newer request from the same AI removes the older notification. Player 9's greeting, warning, and deal to player 1 each replaced the one before.
- **A deal can end before the agent answers.** Player 7's deal to player 1 was pending from turn 99 to 104. Player 5's to player 2, sent on turn 104, was gone on turn 105, when player 5's troop warning came.

## Method

1. In the real DLL, find the text in `.rdata`, then each `lea` instruction in `.text` that loads its address. Look up the function in `.pdata`, and follow a chained entry to its parent. List the calls to it.
2. Build the DLL as [loading.md](loading.md#method) says, with [MinHook 1.3.4](https://github.com/TsudaKageyu/minhook/tree/c3fcafdc10146beb5919319d0683e44e3c30d537), commit `c3fcafd`. After the real DLL loads, compare the function's first 256 bytes with the ones in the file, then hook it.
3. In the hook, copy the statement's first 64 bytes before the call, because the game deletes some statements in it. Log them after the call.
4. Put the DLL in a copy of the core mod in the user mods folder, in place of its link. Load the turn 96 save in [switch-stalls.md](../lua/computer-slots/switch-stalls.md#method), and play three rounds.
5. For the fix, hook the function at `0x1657e0` too, and compare `_ReturnAddress()` with the address after each of the four calls. Compare the bytes of each function the hook reads or calls.
6. Load the turn 96 save with players 0 to 2 as human players, as [local-game-wars.md](../actions/diplomacy/local-game-wars.md#method) says. After the switch back to player 0, set the slots of players 1 and 2 to `SS_TAKEN` again. Without that, player 2 is a computer player, and player 3 sends it no deal.
7. Play five rounds with a script that ends each turn and closes only player 0's sessions. Then load the save again, and leave player 6's deal to player 0 open for 20 s.
8. For the cost, print `GetDiplomaticModifiers` of each AI toward players 0 to 2, and `GetGrievancesAgainst`, before and after. On turn 102, save, load, and list the notifications.
9. Place five crossbowmen for each of players 0 and 1 next to the borders of players 6, 8, and 9. Close the warnings with `CloseSession`.

   On turn 104, do the same for player 2 next to players 5, 6, and 7, and wait 3 s before each switch to its seat, so that its warnings become notifications. Play to turn 118.
10. To check the request hook, compare each logged call with the "Requesting Session (B)" rows of `DiplomacyManager.csv`, in order. Exit to the main menu, start another game, and play two turns.

## Results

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

Date checked: running game on Windows and the game files on 2026-12-23.
