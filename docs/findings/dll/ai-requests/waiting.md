# AI requests that wait for an agent

Status: open. In a running game on Windows, the agents opened their notifications on their own turns and answered them, also after a reload. Leaving requests unanswered cost the agents nothing over 26 turns. A newer request from the same AI replaces the older notification, unless [the DLL keeps it](keeping.md).

What happens to an AI's request that the [hook](hook.md) turns into a notification: what it costs the agent to wait, what gets lost, and how the agent answers it. The [request hook test](../../../roadmap/phase-4/request-hook-test.md) tests the rest.

## Questions

1. Does a settling, spying, or converting warning cost the agent anything while it waits? Only troop warnings and agenda warnings were tested.

## What we know now

### A request the game refuses

One session can be open for each pair of players. On turn 100, player 9 greeted player 1 and sent an agenda warning 2 ms later. The game refused the warning, and no notification came for it. Confirmed on Windows, 2026-12-23. The rest is from game files, on the same date.

- **The refusal isn't an answer.** The function at `0x187660` writes "Already has open session!", deletes the statement, and returns false. It sends no response in the player's name.
- **It doesn't depend on the hook.** The function makes this check for every request that involves a human player.
- **The AI sends a refused agenda comment again.** Player 9's warning came again on turn 101, and became a notification. That is confirmed in the running game.

  The functions at `0x2aee80` and `0x2aef60` send the agenda kudos and warnings. When one is refused, they add it to a list of the AI's. The function at `0x2a3d30` empties that list and sends each one again.
- **Other requests have no such list.** The calls at `0x307223`, `0x58c371`, and `0x944a60` don't read the result, so a request refused there isn't sent again. A refused deal is lost this way too. [The DLL can hold it](keeping.md#a-refused-request).

### What a waiting request costs

Confirmed on Windows, 2026-12-23, over turns 96 to 121.

- **No opinion reason names an ignored request.** `DiplomacyModifiers.csv` logs each change with its reason. The changes toward the agents came from agendas, troops, denouncements, and the like.
- **One AI denounced an agent, for other reasons.** Player 3 denounced player 1 on turn 113. Its opinion was -20 for different governments, -6 for wonders, and -2 for first impressions.
- **A troop warning costs the same for you and an agent.** Each brought -2, "We had troops on their border", with the warning itself. Your warnings and player 1's were closed with no answer, and player 2's waited as notifications.
- **Ignoring it isn't a no.** The troops stayed for 13 turns or more after those warnings. No war, broken promise, or grievance followed for the agents. [A no to a troop warning declares war](../../actions/diplomacy/ai-requests.md#promises), and it did here for you.
- **Most troop warnings don't wait.** They come at the start of the player's own turn. With the agent as the local player by then, they open as a session.

### What a notification keeps

Confirmed on Windows, 2026-12-23.

- **It survives a save and a reload.** All nine requests were still listed after a load on turn 102, and the three deals checked were still pending.
- **Each agent has one for each AI.** A newer request from the same AI removes the older notification. Player 9's greeting, warning, and deal to player 1 each replaced the one before. [The DLL can keep both](keeping.md#a-replaced-notification).
- **A deal can end before the agent answers.** Player 7's deal to player 1 was pending from turn 99 to 104. Player 5's to player 2, sent on turn 104, was gone on turn 105, when player 5's troop warning came.

### How an agent answers

Confirmed on Windows, 2026-12-23. The agent was the local player, on its own turn. The first four requests were opened after a load of the turn 102 save.

- **`Activate(true)` on the notification opens the request again.** The game's log says "Restoring Session", and `DiplomacyStatement` follows. It works for a deal too, with no `ViewPendingDeal`.
- **The state and the actions work as they are.** `proposals` listed a deal's items, and `sessions` a request's options. `SentientSystems_RespondToDeal` and `SentientSystems_RespondToSession` returned `ok`.
- **A refused deal's notification stays for a while.** Its deal was no longer pending, but the notification was still listed 3 s later. It was gone by the next turn.
- **An agenda comment closes by itself.** Its statement came, and no session was open at the next check, so there was nothing to answer.
- **The game can withdraw a deal the AI can't pay for.** With player 9's gold set to 0, its deal to player 1 was no longer pending within 1 s, and nothing opened. The notification went too.

  It doesn't always. Player 4's deal to you offered 2 gold, and it was still pending and opened after 4 s with no gold. `SentientSystems_RespondToDeal` checks `IsValid()` before it accepts, but that wasn't tested on such a deal. A deal that the agent can no longer pay for wasn't tested.

## Method

Play with the hook and the seats that [hook.md](hook.md#method) sets up.

1. For the cost, print `GetDiplomaticModifiers` of each AI toward players 0 to 2, and `GetGrievancesAgainst`, before and after. On turn 102, save, load, and list the notifications.
2. Place five crossbowmen for each of players 0 and 1 next to the borders of players 6, 8, and 9. Close the warnings with `CloseSession`.

   On turn 104, do the same for player 2 next to players 5, 6, and 7, and wait 3 s before each switch to its seat, so that its warnings become notifications. Play to turn 118.
3. For the answers, load the turn 102 save. On each agent's turn, find the notification by the leader's name in `GetSummary()`, and call `Activate(true)`. Answer 1 s later, once `FindOpenSessionID` finds the session.

   For a deal the AI can't pay for, call `GetTreasury():SetGoldBalance(0)` for that AI in `GameCore_Tuner`.

## Results

The answers of the agents, on turns 102 and 103:

| Request | Answer | Result |
| --- | --- | --- |
| Player 7's deal to 1, from turn 99 | Accepted | 21 gold went from player 7 to player 1, and its borders opened |
| Player 11's deal to 1 | Refused | No longer pending, and no gold moved |
| Player 9's agenda warning to 1 | None | It closed by itself |
| Player 6's embassy at 1 | `CHOICE_POSITIVE` | 25 gold went from player 6 to player 1 |
| Player 3's deal to 2, with no gold left | None | Withdrawn before player 2's turn |
| Player 9's deal to 1, with its gold removed as it was opened | None | Withdrawn |
| Troop warnings from 6, 7, and 8 to 2 | `CHOICE_POSITIVE` | "Promise Made" in `DiplomacySummary.csv` for each |

Date checked: running game on Windows and the game files on 2026-12-23.
