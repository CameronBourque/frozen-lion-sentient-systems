# AI requests to a human seat

Status: confirmed. In a running game with Gathering Storm, an AI's troop warning and deal reached an agent in a human seat as notifications. The agent opened and answered them as the local player.

How an AI's request reaches an agent in a human seat while you are the local player, and how the agent answers it. How a request reaches an agent in a computer slot is in [computer-slot-requests.md](computer-slot-requests.md), and the requests are in [ai-requests.md](ai-requests.md).

## Questions

None open.

## What we know now

Players 0, 1, and 2 were human, and you were player 0. Confirmed on Windows, 2026-12-22.

- **The request becomes a notification.** The AIs play after every human player's turn ends, while you are the local player. `DiplomacyManager.csv` read "Not for local adding to notification", then "Notification sent; closing session".
- **No session stays open.** `FindOpenSessionID` found none, no `DiplomacyStatement` fired, and the core mod printed no `AGENT_SESSION`.
- **The notification is the agent's.** `NotificationManager.GetList(1)` held a `NOTIFICATION_DIPLOMACY_SESSION` that read "Chandragupta has sent you a warning." Your own list didn't get it.
- **The agent's state doesn't show a waiting warning.** The `sessions` list was empty, and the text of the warning was nowhere in the state.
- **Activating the notification opens the session again.** With the agent as the local player, `NotificationManager.Find(1, id):Activate(true)` fired `DiplomacyStatement`. The `sessions` list then held the statement and its options.
- **`SentientSystems_RespondToSession` answers it.** `CHOICE_POSITIVE` brought the AI's `POSITIVE` reply, and the session closed. The game's log then showed `MAKE_PROMISE`.
- **A warning waits into the next turn.** Player 10's warning from the start of turn 107 opened and took its answer on turn 108.
- **Activating it while you are the local player loses it.** The notification was gone, no session opened, and the agent couldn't open it afterward.
- **An AI's deal waits like a deal from a human player.** `DealManager.HasPendingDeal(1, 4)` was true. `ViewPendingDeal(1, 4)`, then `SentientSystems_RespondToDeal`, enacted it.
- **The answer has to wait for the statement.** In the same call as `ViewPendingDeal`, the action found no deal from player 8. 2 s after the call, it found player 4's deal.

## Method

1. Load a save with agents in human seats, as [human-seat-saves.md](../../tuner/human-seat-saves.md#method) says. Add the override in [between-human-seats.md](between-human-seats.md#method).
2. In `GameCore_Tuner`, create eight crossbowmen for player 1 with `UnitManager.InitUnit`, on unowned land tiles next to an AI's border. Do the same at a second AI's border.
3. End the round as [tuner/human-seats.md](../../tuner/human-seats.md#method) does, with its one-call switch. Close no session.
4. On the next turn, print each notification in `NotificationManager.GetList(1)` whose type is `NOTIFICATION_DIPLOMACY_SESSION`. Read the end of `DiplomacyManager.csv` in the game's `Logs` folder.
5. Switch to player 1. After `Events.LocalPlayerChanged`, call `Activate(true)` on the notification in `SentientSystemsCore_UI`.
6. After `Events.DiplomacyStatement`, read `sessions` in `SentientSystems_GetState(1)`, and call `SentientSystems_RespondToSession(1, other, "CHOICE_POSITIVE")`.
7. For a deal, call `DealManager.ViewPendingDeal(1, other)`. After `Events.DiplomacyStatement`, call `SentientSystems_RespondToDeal(1, other, true)`.

## Results

A game with 12 civs, with player 1's troops placed on turn 106:

| Request | Opened | Local player | Result |
| --- | --- | --- | --- |
| Player 9's troop warning to player 1, turn 107 | Turn 107 | 1 | Two options in the state. Player 1 promised, and the session closed |
| Player 10's troop warning to player 1, turn 107 | Turn 108 | 1 | The same |
| Player 8's older warning to player 1 | Turn 108 | 0 | The notification was gone, and no session opened |
| The same warning again | Turn 108 | 1 | No notification left to open |
| Player 8's deal to player 2 | Turn 107 | 2 | The session opened, and the answer in the same call found no deal |
| Player 4's deal to player 1 | Turn 108 | 1 | Accepted 2 s later, and `DiplomacyDealEnacted` fired |

Date checked: running game on Windows on 2026-12-22.
