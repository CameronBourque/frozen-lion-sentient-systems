# AI requests in the DLL

Status: open. In a running game on Windows, our DLL's hook logged each diplomacy request that an AI made, and every row matched the game's own log. The game's code shows why a request to an agent stops a local game's round. A fix isn't tested yet.

Which functions of the gameplay DLL carry an AI's request, and what a hook on them can read and change. How the DLL loads is in [loading.md](loading.md). The [request hook test](../../roadmap/phase-4/request-hook-test.md) tests the fix.

## Questions

1. Does a local game's round go on when the notification branch runs for a request to an agent?
2. Does an AI's deal to an agent still hold the round after its session closes?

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

From game files, 2026-12-23. The function at `0x187020` handles a statement once its session is open. It writes "Processing Statement", then does one of these:

- **The sender or the receiver is the local player.** It goes on to show the statement.
- **Neither is, and a check on the game's configuration is true.** It writes "Not for local adding to notification", sends the notification, writes "Notification sent; closing session", and closes the session.
- **Neither is, and the check is false.** It deletes the statement and returns. It sends no notification, and it doesn't close the session.

The check is the call at `0x18705e`. A hosted game wrote both notification lines, as [human-seat-requests.md](../actions/diplomacy/human-seat-requests.md#what-we-know-now) shows, so it is most likely the check for a multiplayer game.

In a local game, the session stayed open and [the round stopped](../actions/diplomacy/local-game-wars.md#ai-requests-while-the-ais-play), which fits the last branch.

## Method

1. In the real DLL, find the text in `.rdata`, then each `lea` instruction in `.text` that loads its address. Look up the function in `.pdata`, and follow a chained entry to its parent. List the calls to it.
2. Build the DLL as [loading.md](loading.md#method) says, with [MinHook 1.3.4](https://github.com/TsudaKageyu/minhook/tree/c3fcafdc10146beb5919319d0683e44e3c30d537), commit `c3fcafd`. After the real DLL loads, compare the function's first 256 bytes with the ones in the file, then hook it.
3. In the hook, copy the statement's first 64 bytes before the call, because the game deletes some statements in it. Log them after the call.
4. Put the DLL in a copy of the core mod in the user mods folder, in place of its link. Load the turn 96 save in [switch-stalls.md](../lua/computer-slots/switch-stalls.md#method), and play three rounds.
5. Compare each logged call with the "Requesting Session (B)" rows of `DiplomacyManager.csv`, in order. Exit to the main menu, start another game, and play two turns.

## Results

The 17 requests of turns 96 to 98, with player 0 as the only human player:

| Turn | To player 0 | Between two AIs |
| --- | --- | --- |
| 96 | A spying warning from 9, deals from 6 and 10, a denouncement from 11 | None |
| 97 | A deal from 1 | 6 |
| 98 | None | 6 |

After an exit to the main menu, the DLL and its hook loaded again in a new game, which played to turn 3. No crash dump was written.

Date checked: running game on Windows and the game files on 2026-12-23.
