# Wars and AI requests in a local game

Status: confirmed. In a local game, an agent declared war, made peace, and answered an AI's warning on its own turn. An AI's request to an agent while the AIs play stops the round until it's closed, and only the local player can read it. A deal to any other human player stops it for good.

[A hosted game's mode](../../tuner/local-game-mode.md), set by Lua, or a hook in a DLL of our own frees both.

When a war, a peace, or an AI's request takes effect for an agent in a human seat of a local game, where the players take their turns one at a time.

How the game gets its human seats is in [local-human-seats.md](../../tuner/local-human-seats.md), and deals are in [local-game-deals.md](local-game-deals.md). A hosted game is in [human-seat-wars.md](human-seat-wars.md) and [human-seat-requests.md](human-seat-requests.md).

## Questions

None open.

## What we know now

Players 0, 1, and 2 were human, and you were player 0. Confirmed on Windows, 2026-12-23.

### War and peace

- **An agent's war begins on its own turn.** With player 1 as the local player, its wars on an AI, on player 2, and on you each began within 2 s. Player 2's on an AI and on you did too.
- **It also begins with no switch.** With you as the local player, `SentientSystems_DeclareWar(1, 2, "SURPRISE_WAR")` and the same call from player 2 on you each began a war within 3 s. The action now sends the player operation, as [in a hosted game](human-seat-wars.md#war). Confirmed on Windows, 2026-12-31.
- **A war sent as a session needs the switch.** On player 1's turn, with you as the local player, `SentientSystems_DeclareWar(1, 5)` sent a session, returned `ok`, and no war began. A war on a city-state, sent as a player operation, began.
- **The wars hold.** They were still on 9 turns later, with every seat human on your turns.
- **An AI and a city-state answer a peace within 2 s.** Player 4 and city-state 12 made peace with player 1, and player 5 with player 2.
- **Peace with a human player gets stuck, as a deal does.** `SentientSystems_ProposePeace(1, 0)` returned `ok`, and the offer stayed pending with player 1. See [local-game-deals.md](local-game-deals.md#a-deal-sent-the-normal-way). With our DLL, [it arrives](../../dll/human-deals.md#peace-offers).
- **Peace written on the receiver's turn works.** Accepting ended the war within 2 s, between the two agents and between player 1 and you. Refusing left it on, for player 2 and for you.
- **No notification of the wars reached you.** Your list had none with `DIPLO` in its type on turn 97.

### AI requests on the agent's turn

- **The session opens on that turn.** The state's `sessions` list held the statement and its options, and `SentientSystems_RespondToSession` answered it.
- **A troop warning works to the end.** Player 9's `WARNING_TOO_MANY_TROOPS_NEAR_ME` reached player 1 at the start of its turn 97. `CHOICE_POSITIVE` brought the game's `MAKE_PROMISE`.
- **An open session blocks the agent.** Until player 1 answered player 9's greeting, its wars were refused and its end turn made its turn active again.

### AI requests while the AIs play

Both agents' turns were over.

- **The round stops.** Player 5's `DIPLOMATIC_KUDO` to player 1 held the round for 46 s, until the test closed the session. In a hosted game, such a request becomes a notification.
- **Only the local player can read it.** For any other agent, the state showed `"unknown": true`, with no text and no options. A switch to that agent afterward didn't change that.
- **The last agent can stay the local player.** With player 2 left as the local player after its turn, a deal from player 3 was in its `proposals`, with every item. The statement of a warning from player 10 reached it too.
- **`GetSessionInfo` doesn't name the request.** It holds only `FromPlayer` and `ToPlayer`.
- **The log names it.** `DiplomacyManager.csv` had the statement's type, such as `RESIDENT_EMBASSY` or `DENOUNCE`, while the session was still open. It doesn't list the options.
- **Closing it frees the round.** `CHOICE_EXIT` worked with you as the local player, and the next AI played. With a check every 0.5 s, each request was closed at the first check that saw it.
- **The agent can't answer later.** On its next turn, no session was open, and both responses were refused.
- **The AIs didn't ask again.** Players 6 and 10 asked player 1 for an embassy on turn 96, and player 3 sent player 2 a deal. None repeated it on turn 97.
- **A direct reply doesn't close it.** `DiplomacyManager.AddResponse(session, 1, "POSITIVE")` was processed, and the session stayed open.

### An AI's deal while the AIs play

- **The local player can answer it.** Player 2 refused player 3's deal within 0.3 s, as the local player, and the next AI played. Your own deals from players 6 and 10 were refused the same way while you were the local player.
- **For another human player, it stops the round for good.** Player 3's deal to player 2 did while you were the local player, and player 6's deal to you did while player 2 was. `HasPendingDeal` stayed true, and the AI's turn never ended.
- **No answer freed it.** After a switch to the receiver, a refusal closed the session, and the deal stayed pending. An acceptance enacted the deal, and it stayed pending too.
- **Withdrawing it didn't either.** `CLOSED` from each side and both players in `SS_COMPUTER` slots changed nothing.
- **A hook in our DLL lets the round go on.** The deal waits as a notification. See [dll/ai-requests/hook.md](../../dll/ai-requests/hook.md#a-hook-that-lets-the-round-go-on). So does [a hosted game's mode](../../tuner/local-game-mode.md), with no DLL.
- **The items can be read.** Before any answer, `DealManager.GetWorkingDeal(DealDirection.OUTGOING, 3, 2)` held all six.
- **A switch between the two deals saved one round.** Player 2 stayed the local player until it refused player 3's deal. The switch to you came before player 6's deal, and the round ended. It worked because the order of the deals was known from an earlier load.

### Agents in computer slots while the AIs play

- **The rounds don't stop.** With both agents in `SS_COMPUTER` from the end of player 2's turn to the start of yours, eight rounds ran with no wait for an agent.
- **The native AI acts for them.** The game dropped an AI's warning to each agent, and one in player 2's name to player 9, with "Requesting session between two AIs!". Each brought a promise "From AI to AI". A deal between players 8 and 2 was enacted on turn 104.

## Method

1. Load the turn 96 save, set the seats, and clear the spies' escape routes, as [local-game-deals.md](local-game-deals.md#method) says. End player 0's turn.
2. On player 1's turn, call `SentientSystems_DeclareWar` for an AI and a city-state before the switch, then for an AI, player 2, and player 0 after it. Read `IsAtWarWith` 2 s after each call.
3. In `GameCore_Tuner`, create crossbowmen for player 1 next to an AI's border, as [human-seat-requests.md](human-seat-requests.md#method) says.
4. Repeat the wars for player 2. End its turn, and switch back to player 0.
5. While the AIs play, read `FindOpenSessionID` for each agent and AI. For an open session, read `sessions` in `SentientSystems_GetState`, before and after a switch to the agent. Then close it.
6. Answer your own AI sessions only after the leader screen has opened. A deal session closed earlier leaves the screen open, and the round stops.
7. Play to turn 105. To test the computer slots, set both agents to `SS_COMPUTER` on `Events.PlayerTurnDeactivated` for player 2, and back to `SS_TAKEN` on `Events.PlayerTurnActivated` for player 0.
8. Propose peace from each agent on its own turn. For a human receiver, write the deal on the receiver's turn as [local-game-deals.md](local-game-deals.md#method) does, with this item in place of the gold:

	```lua
	local item = deal:AddItemOfType(DealItemTypes.AGREEMENTS, from)
	item:SetSubType(DealAgreementTypes.MAKE_PEACE)
	item:SetLocked(true)
	```

9. For an AI's deal, load the save again and play one round. Player 3 sends player 2 a deal in each load, and player 6 sends you one. Keep player 2 as the local player after its turn, and read `proposals`. Answer with `SentientSystems_RespondToDeal`, and read `HasPendingDeal` 2 s later.
10. Read what the AIs sent in `DiplomacyManager.csv` and `DiplomacyDeals.log`, in the game's `Logs` folder.

## Results

The wars, on turn 96:

| War | Local player | Result |
| --- | --- | --- |
| 1 on AI 5 | 0 | `ok`, and no war |
| 1 on city-state 12 | 0 | At war |
| 1 on AI 4, on player 2, and on you | 1 | At war |
| 2 on AI 5 and on you | 2 | At war |

The peace, on turns 105 and 106:

| Peace | Sent | Result |
| --- | --- | --- |
| 1 to AI 4 and to city-state 12 | Normally | At peace |
| 1 to you | Normally | Pending with player 1, then withdrawn |
| 2 to 1 | Written on player 1's turn | Accepted, and at peace |
| 2 to AI 5 | Normally | At peace |
| 0 to 2 | Written on player 2's turn | Refused, and still at war |
| 1 to 0 | Written on your turn | Accepted, and at peace |
| 2 to 0 | Written on your turn | Refused, and still at war |

The AIs' deals, on turn 96:

| Deal | Local player | Answer | Result |
| --- | --- | --- | --- |
| 3 to 2 | 0 | Refused after a switch to 2 | Still pending, and the round stopped |
| 3 to 2 | 2 | Refused | Cleared, and the next AI played |
| 6 to 0 | 2 | Accepted after a switch to 0 | Enacted, still pending, and the round stopped |
| 6 to 0 | 0 | Refused | Cleared, and the next AI played |

Date checked: running game on Windows on 2026-12-23.
