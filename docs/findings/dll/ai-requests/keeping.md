# Keeping every AI request

Status: confirmed. In a running game on Windows, two more hooks in our DLL kept the requests that the game replaces or refuses. Each one reached the agent as its own notification.

How the DLL keeps a request that [the game would lose](waiting.md#a-request-the-game-refuses). The hook that makes the notifications is in [hook.md](hook.md).

## Questions

1. What stopped one game as turn 101 began, with the DLL that the repo builds? See [the stop](#a-stop-on-turn-101). It came in one of three runs with the hook that keeps replaced notifications. The one run of the build before that hook passed turn 101.

## What we know now

The offsets are from the start of `GameCore_XP2_FinalRelease.dll` in Civ VI 1.0.12.74. What the functions do is from game files, and the results are confirmed on Windows, 2026-12-23.

### A replaced notification

- **The game marks the older one.** When a diplomacy notification comes, the function at `0x653280` runs for each older one in the list. If both are from the same player, it sets the byte at `0x19c` of the older one, and the game removes it.

  It acts only when the newer one is a `NOTIFICATION_DIPLOMACY_SESSION`. Each notification has a list of values at `0x140`, and the function reads `FromPlayer` and `StatementType` from it. The keys are hashes of those names, made as [the statement's type](hook.md#the-request) is.
- **The hook clears that mark when the types differ.** So a warning stays beside a deal from the same AI. A newer request of the same type still replaces the older one.
- **The game does the rest.** The notifications stay in its own list, and it saves them. After a load, all 11 were there, with three from player 10 to player 2.
- **The agent can answer them in any order.** Player 1 accepted player 9's deal while two of its warnings waited. On its next turn, it answered the troop warning.

### A stop on turn 101

Confirmed on Windows, 2026-12-31, in one of three runs of the same rounds.

- **Your turn didn't begin on the screen.** In `GameCore_Tuner`, player 0's turn was active. In `SentientSystemsCore_UI`, no player's was, and that didn't change for more than a minute, until the save was loaded again.
- **It isn't the stop that [the hook on the game mode](hook.md) fixes.** No session was open, and no AI's turn was active.
- **An open leader screen stops a turn too, but none was open here.** In another run, a script closed the session of player 11's denouncement and left its goodbye on the screen. The round waited more than three minutes, with player 17's turn active, and went on when the screen closed.
- **No thread was in the DLLs.** One sample of each thread found none in the game's gameplay DLL or in ours. The game still answered the tuner, and wrote no crash dump.

### A refused request

- **It takes two requests at almost the same time.** An agent's session closes as soon as its notification is sent. With you as the receiver, the session stays open until you answer.
- **An AI with a session already open didn't ask.** A script opened a troop warning from each AI to you as its turn began. Players 6 and 10 then sent you no deal, and player 11 no denouncement, which they did on that turn in the other runs. Confirmed, 2026-12-31.
- **The hook can hold the statement itself.** The game deletes a refused statement, and its callers don't use it after the call. So the hook on `0x187660` keeps it, skips the call, and returns true.
- **It holds only an AI's request to a human player.** The call at `0x58c371` also sends the deals of human players, and the game still refuses those. Lua's `RequestSession` goes through another function, at `0x1878d0`, so the hook doesn't see it.
- **A newer one of the same type replaces the held one.** Its notification would do the same. One of another type waits behind it, and goes out when the pair's next session closes.
- **It goes out once the session closes.** The function at `0x186e50` handles the waiting statements on each update of the game. The hook on it first sends each held request whose pair has no session. For the agents, that took up to 3.4 s.
- **An agenda comment isn't held.** The hook lets the game refuse the calls that return to `0x2aeef2` and `0x2af05b`, because [the AI sends those again](waiting.md#a-request-the-game-refuses).
- **A deal or a demand that is no longer pending is dropped.** The function at `0x58ab20` is behind `HasPendingDeal`. The same call sends both, as `MAKE_DEAL` and `MAKE_DEMAND`, but no demand came in the tests. The hook asks it with the AI first, because a held deal is pending only on that side.
- **A held request isn't saved.** It is in the DLL's memory until it goes out.

All the hooks ran on one thread of the game, so the list of held requests needs no lock.

## Method

1. Add the two hooks to the DLL of [hook.md](hook.md#method), and compare the bytes of each function they use.
2. To make the game refuse a request, add a test switch. Before each request of an AI to players 0 to 2, it makes a troop warning with the function at `0x18c480` and sends it. The real request then meets an open session.
3. Load the turn 102 save of [waiting.md](waiting.md#method), and play two rounds with the switch off. List the notifications.
4. Load it again, and play three rounds with the switch on. Answer some of the requests on the agents' turns. On turn 104, save.
5. Load that save, and list the notifications. While player 5's deal to player 0 is held, call `SendWorkingDeal(DealProposalAction.REJECTED, 5, 0)`, then close the warning.

For the DLL that the repo builds, do step 9 of [hook.md](hook.md#method), and play eight rounds. To test the refusals, add the switch of step 2 to a copy of its source, and log each request that is held, sent, or dropped. Play turn 96 with the switch on, and withdraw player 10's deal to player 0 while it is held.

The switch is a file in the game's `Logs` folder. The game empties that folder when it starts, so make the file after that.

## Results

With the DLL that the repo builds, eight rounds from turn 96, 2026-12-31. The AIs' requests made 13 notifications for the agents, and all 13 were listed on turn 104. These AIs had more than one:

| Receiver | From | Notifications, oldest first |
| --- | --- | --- |
| Player 1 | Player 8 | An embassy, an agenda warning |
| Player 1 | Player 9 | A greeting, an agenda warning, a deal |
| Player 2 | Player 10 | An agenda warning, a deal |

With the hooks for refused requests added, the same eight rounds gave the same 13 notifications, and none stopped. The game refused player 9's agenda warning on turn 100, and the AI sent it again on turn 101.

With the switch in a copy of that source, on turn 96:

| Refused request | Result |
| --- | --- |
| Player 3's deal to player 2, and the embassies of players 6 and 10 to player 1 | A notification beside the warning |
| Player 6's deal and player 11's denouncement to player 0 | Opened on the screen after the warning was closed |
| Player 10's deal to player 0, withdrawn while held | Dropped |

The rest of the results are from the test DLL.

With the switch off, on turns 102 and 103:

| Receiver | Older request, kept | Newer request |
| --- | --- | --- |
| Player 1 | Player 8's embassy | Its agenda warning |
| Player 1 | Player 9's agenda warning | Its deal |
| Player 2 | Player 10's agenda warning | Its deal |

With the switch on, on turns 102 to 104:

| Refused request | Result |
| --- | --- |
| Deals from 9 and 5 to player 1, and from 10, 5, and 8 to player 2 | A notification beside the warning |
| Deals from 9, 10, and 4 to player 0 | Opened on the screen after the warning was closed |
| Player 5's deal to player 0, withdrawn while held | Dropped |
| Player 8's agenda warnings to player 1 | Refused, and sent again by the AI |

No crash dump was written.

Date checked: running game on Windows and the game files on 2026-12-23, and the DLL that the repo builds in a running game on 2026-12-31.
