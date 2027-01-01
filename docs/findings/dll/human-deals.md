# Deals between human players through the DLL

Status: open. In a running local game on Windows, one more hook in our DLL delivered deals and peace offers sent the normal way between you and the agents, and between the agents. Each receiver opened and answered them on its own turn.

Why a local game keeps such a deal with its sender, and the hook that delivers it. What happens without the DLL is in [local-game-deals.md](../actions/diplomacy/local-game-deals.md). The hook on the AIs' requests is in [ai-requests/hook.md](ai-requests/hook.md).

## Questions

1. Do two offers that cross hide each other in a hosted game too?

## What we know now

The offsets are from the start of `GameCore_XP2_FinalRelease.dll` in Civ VI 1.0.12.74.

### Why the deal stays with its sender

From game files, 2026-12-23.

- **The game sends the receiver no notification.** The function at `0x187020` handles each statement of a session. When one side is the local player, it asks at `0x1870c2` whether the game mode is anything but `SINGLEPLAYER`. If it isn't, the game only shows the statement on this screen.
- **The receiver's side is pending through its notification.** The function at `0x58ab20`, behind `HasPendingDeal`, looks for a deal's notification in the receiver's list. With none, `HasPendingDeal(receiver, sender)` is false, and `ViewPendingDeal` has nothing to open.
- **The turn begins again because of the pending deal.** At `0x5c861`, the end of a turn asks the same question. In a local game, a pending deal holds the turn.

### The hook that delivers it

Confirmed on Windows, 2026-12-23.

- **It answers the check at `0x1870c2` with true, when both sides are human.** A second hook, on the function at `0x187020`, tells it which statement is being handled. An AI's request to you keeps the game's own answer, so it still opens on your screen.
- **The hook on the turn's end is needed too.** [ai-requests/hook.md](ai-requests/hook.md#a-hook-that-lets-the-round-go-on) describes it. With it, the turns of players 0 and 1 ended with their deals pending.
- **The deal arrives as in a hosted game.** The receiver gets a `NOTIFICATION_DIPLOMACY_SESSION`, such as "Ambiorix has proposed a deal." `HasPendingDeal` is true from both sides.
- **The receiver answers on its own turn.** `ViewPendingDeal` opened the deal, and `SentientSystems_RespondToDeal` accepted or refused it. Your own deals opened the leader screen.
- **The sender hears of an acceptance.** It got a notification such as "Poundmaker has accepted your deal." A newer deal from the same player replaces that one.
- **A waiting deal survives a save and a reload.** Player 2 accepted your deal of turn 103 on turn 104, after a load.
- **Open borders work.** They held after the deal, with `SetDuration(20)` on the item. Without a duration, they ended at once.

### Peace offers

Confirmed on Windows, 2026-12-31.

- **A peace offer arrives as any deal does.** `SentientSystems_ProposePeace` sent one each way between you and each agent, and between the two agents. Each receiver got "Ambiorix has proposed a deal." or the same text with the sender's leader.
- **Accepting ends the war within 2 s, and refusing leaves it on.** The first item of each opened deal was `MAKE_PEACE`.
- **A waiting peace offer survives a save and a reload.** Three offers of turn 107 were answered on turn 108, after a load.

### A war or a denouncement from you

Confirmed on Windows, 2026-12-31. The calls were the leader screen's own, `RequestSession` with `DENOUNCE` and with `DECLARE_SURPRISE_WAR`.

- **Each takes effect at once.** You were at war with player 1 within 4 s, and player 2 was denounced on that turn.
- **The agent gets a notification.** The texts were "Ambiorix has declared war on your civilization." and "Ambiorix has denounced your civilization." No session stayed open.

### Two offers that cross

- **The newer offer hides the older one.** You sent player 1 a deal, and it sent you one before it answered. `ViewPendingDeal(1, 0)` then opened player 1's own deal, and its incoming deal had no items. It happened in both tries.
- **The newer one still works.** You accepted it on your next turn.
- **So an agent has to answer a player's deal before it sends that player one.**

## Method

1. Add the two hooks to the DLL of [ai-requests/keeping.md](ai-requests/keeping.md#method). The test for a human player is the function at `0x2f9830`, on the player that `0x44f00` returns.
2. Load the turn 102 save of [ai-requests/waiting.md](ai-requests/waiting.md#method), with players 0 to 2 as human players.
3. On each sender's turn, send a deal as [local-game-deals.md](../actions/diplomacy/local-game-deals.md#a-deal-sent-the-normal-way) says. Close the session after 2 s, and end the turn.
4. On each receiver's turn, call `ViewPendingDeal(receiver, sender)`. After 2 s, call `SentientSystems_RespondToDeal`, and read the gold of both.
5. Save on turn 104 with a deal waiting, start the game again, and answer it.
6. For the crossed offers, send a deal back before you answer.
7. For the DLL that the repo builds, do step 9 of [ai-requests/hook.md](ai-requests/hook.md#method), and send the deals of the first table below. Save on turn 97 with three of them waiting, load that save, and call type 7332 again.
8. Declare the wars between players 0 to 2 on turns 97 and 98, and play to turn 107. Check that `IsDiplomaticActionValid("DIPLOACTION_MAKE_PEACE", other, true)` is true for each pair.
9. Send the peace offers on each sender's turn. Save on turn 108, load that save, and answer the rest.

## Results

With the DLL that the repo builds, 2026-12-31:

| Turn | Deal | Answer | Result |
| --- | --- | --- | --- |
| 96 | 0 to 1, 60 gold | Accepted | Moved |
| 96 | 0 to 2, 50 gold | Refused | No change |
| 96 | 1 to 2, 31 gold | Accepted | Moved |
| 96 | 1 to 0, 40 gold | Accepted on turn 97, after a reload | Moved |
| 96 | 2 to 0, 35 gold | Refused on turn 97, after a reload | No change |
| 96 | 2 to 1, 30 gold | Accepted on turn 97, after a reload | Moved |
| 107 | 0 to 1, peace | Refused | Still at war |
| 107 | 1 to 2, peace | Refused | Still at war |
| 107 | 1 to 0, peace | Accepted on turn 108, after a reload | At peace |
| 107 | 2 to 0, peace | Refused on turn 108, after a reload | Still at war |
| 107 | 2 to 1, peace | Accepted on turn 108, after a reload | At peace |
| 108 | 0 to 2, peace | Accepted | At peace |

Every round from turn 96 to 109 ended. The one on turn 102 waited for a leader screen that the script had left open, with [no session behind it](ai-requests/keeping.md#a-stop-on-turn-101), and went on once the screen closed. No crash dump was written.

With the test DLL, 2026-12-23:

| Turn | Deal | Answer | Result |
| --- | --- | --- | --- |
| 102 | 0 to 1, 60 gold | Accepted | Moved |
| 102 | 0 to 2, 50 gold | Refused | No change |
| 102 | 1 to 2, 31 gold | Accepted | Moved |
| 102 | 1 to 0, 40 gold | Accepted on turn 103 | Moved |
| 102 | 2 to 0, 35 gold | Refused on turn 103 | No change |
| 102 | 2 to 1, 30 gold | Accepted on turn 103 | Moved |
| 103 | 0 to 2, 22 gold and open borders with no duration | Accepted on turn 104, after a reload | Gold moved |
| 103 | 1 to 0, open borders with no duration for 15 gold | Accepted on turn 104 | Gold moved, and the borders ended at once |
| 104 | 0 to 1, open borders for 15 gold | Accepted | Gold moved, and the borders were open on turn 105 |
| 104 | 1 to 2, 11 gold | None | Still waiting on turn 105 |
| 105 | 0 to 1, 5 gold, crossed by 1 to 0, 6 gold | Only the second could be answered | 6 gold moved |
| 105 | 2 to 0, 7 gold | Accepted on turn 106 | Moved |
| 106 | 0 to 1, 8 gold, crossed by 1 to 0, 9 gold | Only the second could be answered | 9 gold moved |

Player 2's turn began again once, at the end of turn 102. It did in earlier rounds with no such deals too. No crash dump was written.

Date checked: running game on Windows and the game files on 2026-12-23, and the DLL that the repo builds in a running game on 2026-12-31.
