# Requests to a computer slot

Status: open. How a request reaches a held-back computer player, and how the player answers it, are confirmed in a running game with Gathering Storm, with calls sent through the tuner. Why some sessions end with no statement is not known.

How an AI's request, such as a promise or a deal, reaches a computer player whose native AI is held back, and how that player answers it. This is question 5 of the [computer slot test](../../../design/agents/slot-type.md#computer-slot-test). The requests and their options are in [ai-requests.md](ai-requests.md).

## Questions

1. Why did player 9's troop warning to held-back player 11 go away with no statement and no `DiplomacySessionClosed`, and player 7's session with player 11 close with no statement?
2. Does a deal from an AI that plays while the held-back player is a computer player wait for its turn the same way? No AI proposed a deal to player 11 in 16 turns.

## What we know now

The native AI was held back the way [lua/computer-slots/hold-back.md](../../lua/computer-slots/hold-back.md#what-we-know-now) describes. A held-back player is the human player from its turn start until player 0's next turn start, and a computer player the rest of the round.

An AI asks a held-back player the same way it asks a human player, whichever of the two the held-back player is when the AI plays. Confirmed on Windows on 2026-12-20.

### While it is the human player

A request comes as a leader screen. Players 5 and 6 play after player 1, while held-back player 1 was still the human player:

- Player 5's `MAKE_DEAL` and player 6's `RESIDENT_EMBASSY` each sent `Events.DiplomacyStatement` to player 1 on that AI's turn.
- The core mod printed `AGENT_SESSION 1`, as it does for a session outside the human player's turn.
- `SentientSystems_RespondToDeal(1, 5, true)` enacted the deal, and player 1 gained open borders from player 5.
- `SentientSystems_RespondToSession(1, 6, "CHOICE_POSITIVE")` brought player 6's `HUMAN_ACCEPT_DEAL` reply.

### While it is a computer player

The session waits for the held-back player's turn. Players 1, 7, 8, 9, and 10 play before player 11, while player 0 was the human player:

- With player 11's troops next to their borders, players 1, 8, 9, and 10 each opened a session with player 11.
- `FindOpenSessionID` found the sessions of players 8 and 9 open through the turns of players 0 to 8, with no `DiplomacyStatement`. The AI turns went on while they were open.
- When player 11's turn started, `DiplomacyStatement` sent each waiting `WARNING_TOO_MANY_TROOPS_NEAR_ME` to player 11, one at a time.
- The core mod printed no `AGENT_SESSION`, since the session came during player 11's own turn.
- `SentientSystems_RespondToSession(11, other, "CHOICE_POSITIVE")` answered each, and the AI's `POSITIVE` reply closed the session.
- Player 10's diplomatic modifiers toward player 11 then listed "We had troops on their border", with no broken promise.

### What else happens

- **The native AI doesn't answer for the held-back player.** No session with player 11 had a reply before player 11 answered it.
- **Some sessions end with no statement.** Player 9's session with player 11 was gone at player 11's turn start, with no `DiplomacySessionClosed`. Player 7's session with player 11 closed at player 0's turn start, with no statement.

## Method

1. Hold back a player with the handler in [lua/computer-slots/hold-back.md](../../lua/computer-slots/hold-back.md#method).
2. Add the listeners in step 1 of the [AI sessions method](sessions.md#method). Poll each pair's `FindOpenSessionID` as [between-ais.md](between-ais.md#method) does.
3. To get a troop warning, create eight crossbowmen for the held-back player with `UnitManager.InitUnit` in `GameCore_Tuner`, on unowned land tiles next to an AI's border. Tiles inside a third player's borders push the units out.
4. End each turn from `SentientSystemsCore_UI`. Answer each session for the local player with `SentientSystems_RespondToDeal` or `SentientSystems_RespondToSession`.
5. Read `GetDiplomaticAI():GetDiplomaticModifiers` of the AI toward the held-back player.

## Results

A single-player game with Gathering Storm, on turn 96, with 12 civs and player 0 as Ambiorix:

| Call | Result | Date |
| --- | --- | --- |
| Hold back player 1, and end turns 106 to 108 | Player 5's deal and player 6's embassy request came as leader screens on their turns. Player 1 accepted each | 2026-12-20 |
| Hold back player 11, and end turns 96 to 108 | No AI opened a session with player 11 | 2026-12-20 |
| Eight crossbowmen of player 11 in player 0's territory, 3 to 5 tiles from a city of player 10, turns 104 to 108 | The game pushed the units out, and no AI opened a session with player 11 | 2026-12-20 |
| Eight crossbowmen of player 11 on unowned tiles next to player 10's border, turns 108 to 112 | Players 1 and 10 on turn 108, and player 8 on turn 111, sent troop warnings at player 11's turn start. Player 11 promised each. Player 9's session went away with no statement | 2026-12-20 |

Date checked: running game on Windows on 2026-12-20.
