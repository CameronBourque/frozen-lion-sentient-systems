# AI requests that wait for an agent

Status: open. In a running game on Windows, leaving requests unanswered cost the agents nothing over 26 turns. A newer request from the same AI replaces the older notification. An agent answering one later isn't tested yet.

What happens to an AI's request that the [hook](hook.md) turns into a notification: what it costs the agent to wait, what gets lost. The [request hook test](../../../roadmap/phase-4/request-hook-test.md) tests the rest.

## Questions

1. Can the agent open the notification on its own turn and answer the request, also after a reload?
2. What happens to a deal that is sent while the pair has an open session?
3. Does a settling, spying, or converting warning cost the agent anything while it waits? Only troop warnings and agenda warnings were tested.

## What we know now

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
- **Ignoring it isn't a no.** The troops stayed for 13 turns or more after those warnings. No war, broken promise, or grievance followed for the agents. [A no to a troop warning declares war](../../actions/diplomacy/ai-requests.md#promises), and it did here for you.
- **Most troop warnings don't wait.** They come at the start of the player's own turn. With the agent as the local player by then, they open as a session.

### What a notification keeps

Confirmed on Windows, 2026-12-23.

- **It survives a save and a reload.** All nine requests were still listed after a load on turn 102, and the three deals checked were still pending.
- **Each agent has one for each AI.** A newer request from the same AI removes the older notification. Player 9's greeting, warning, and deal to player 1 each replaced the one before.
- **A deal can end before the agent answers.** Player 7's deal to player 1 was pending from turn 99 to 104. Player 5's to player 2, sent on turn 104, was gone on turn 105, when player 5's troop warning came.

## Method

Play with the hook and the seats that [hook.md](hook.md#method) sets up.

1. For the cost, print `GetDiplomaticModifiers` of each AI toward players 0 to 2, and `GetGrievancesAgainst`, before and after. On turn 102, save, load, and list the notifications.
2. Place five crossbowmen for each of players 0 and 1 next to the borders of players 6, 8, and 9. Close the warnings with `CloseSession`.

   On turn 104, do the same for player 2 next to players 5, 6, and 7, and wait 3 s before each switch to its seat, so that its warnings become notifications. Play to turn 118.

## Results

The changes in opinion are in the section on [what a waiting request costs](#what-a-waiting-request-costs).

Date checked: running game on Windows and the game files on 2026-12-23.
