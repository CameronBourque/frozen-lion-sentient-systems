# Opening the requests that wait for an agent

Status: confirmed. In a running game with Gathering Storm, a handler opened the requests that waited for an agent in a human seat one at a time, at the switch to its seat. Each one was answered or closed, and the round went on.

When a request that a notification opens shows as an open session, what happens when nothing opens, and what an agent sees while your leader screen is open with it. How a request becomes a notification is in [human-seat-requests.md](human-seat-requests.md).

## Questions

None open.

## What we know now

Players 0, 1, and 2 were human, and you were player 0. Confirmed on Windows, 2026-12-30.

### When a session opens

- **It opens on a later batch of game events.** Right after `Activate(true)`, `FindOpenSessionID` found no session, and the notification wasn't dismissed. At the next `Events.GameCoreEventPublishComplete`, 0.03 to 0.07 s later, the session was open.
- **It works on the switch event too.** Called in a handler of `Events.LocalPlayerChanged`, `Activate(true)` opened the session two batches later.
- **The batches come without a pause.** `Events.GameCoreEventPublishComplete` fired 179 times in 3 s with no one acting, so a handler on it needs no other event.
- **The notification is dismissed with the statement, but stays listed.** `IsDismissed()` was true from then on, and `NotificationManager.GetList` still held the notification.
- **It opens a deal from you.** `Activate(true)` works for a deal from a person or another agent, with no `ViewPendingDeal`. `SentientSystems_RespondToDeal` then enacted your deal, and the gold moved.

### When nothing waits for an answer

A comment and a denouncement have the same notification type as a request, `NOTIFICATION_DIPLOMACY_SESSION`.

- **A comment or a denouncement closes by itself.** Its session opened, and the core mod closed it as a goodbye two batches later.
- **"Has accepted your deal" opens no session.** The notification was dismissed at the next batch, and `DiplomacySessionClosed` fired.
- **A withdrawn deal opens nothing and stays.** The sender's gold was set to 0, and its deal was no longer pending. `Activate(true)` opened no session, fired no event, and left the notification listed and not dismissed. A second call did the same.

### A session closed with no answer

- **A deal is gone.** After `CloseSession`, it was no longer pending, no gold moved, and its sender got no notification.
- **A troop warning brings nothing.** Player 6's warning to player 1 was closed with no answer. They weren't at war on the next turn.

### The session signal

The agent's turn is still active at its switch, though the agent is [done](../../../design/architecture/held-requests.md#agents-that-are-done). So a session signal that waits for the turn to be over never comes.

Your deal to an agent that is done fires `DiplomacyStatement` twice: once as you send it, and once as it opens at the agent's switch. Only the second one is the agent's to answer.

### Your session still open at the switch

A deal sent from Lua leaves your session with the agent open, where the leader screen closes it.

- **It stops the switch.** With your session still open, no `DiplomacyStatement` fires at the switch to the agent, so nothing tells the bridge of it.
- **The agent can answer it there.** `SentientSystems_RespondToDeal` enacted the deal, the session closed, and the round went on.
- **Closed before the switch, the deal still waits.** After you call `CloseSession` for your own session, the notification stays in the agent's list and opens as usual.

### Your leader screen beside an agent

- **The overview opens no session.** With your leader screen on player 1's overview, player 1's state and actions were as usual.
- **The game takes the agent's orders while you write a deal.** With your deal screen open, player 1 founded a city, moved a unit, and set its research and production. Each took effect, and the event that core waits for fired.
- **The agent can declare war on you then.** The war began at once. Your deal screen and its session stayed open until you closed them, and the round went on.
- **The game reports your session as the agent's too.** `FindOpenSessionID(0, 1)` finds it, but player 1's incoming deal is empty until it has the seat, also after you send the deal.

## Method

1. Load a save with agents in human seats, as [human-seat-saves.md](../../tuner/human-seat-saves.md#method) says. Set `ExposedMembers.SentientSystems.agentPlayers` to the agents, and add the override in [between-human-seats.md](between-human-seats.md#method).
2. In `SentientSystemsCore_UI`, log `DiplomacyStatement`, `DiplomacySessionClosed`, and `NotificationDismissed`. At each `GameCoreEventPublishComplete`, count the batch and log each change of `FindOpenSessionID`.
3. For your leader screen, fire `LuaEvents.DiplomacyRibbon_OpenDiplomacyActionView(1)`, then call `DiplomacyManager.RequestSession(0, 1, "MAKE_DEAL")`, then have player 1 act through core. Read its units, cities, and research, and the `ACTION_DONE` lines.
4. End your turn, and switch to an agent with the one-call switch in [tuner/human-seats.md](../../tuner/human-seats.md#method). Call `Activate(true)` on one notification, and read `FindOpenSessionID` in the same call.
5. For a withdrawn deal, call `GetTreasury():SetGoldBalance(0)` for the sender in `GameCore_Tuner` before you open it.
6. For troop warnings, create six crossbowmen for player 1 next to the borders of three AIs, and end the round.
7. For the whole list, add a handler on `GameCoreEventPublishComplete`. While `SentientSystems_FindSessionFromOther` finds a session, it waits. If not, it opens the next notification that isn't dismissed and that it hasn't tried, then waits up to 10 batches for a session.

## Results

What the handler of step 7 opened for player 1 at one switch, on turn 98. No leader screen opened:

| Notification | Answer | Result |
| --- | --- | --- |
| Denouncements from players 10 and 11 | None | The core mod closed each one |
| Troop warnings from players 5, 7, and 8 | `CHOICE_POSITIVE` | `MAKE_PROMISE` in `DiplomacyManager.csv` for each, and the session closed |
| Troop warning from player 6 | Closed with `CloseSession` | The next request opened |

After the last one, the round went on to turn 99.

Date checked: running game on Windows on 2026-12-30.
