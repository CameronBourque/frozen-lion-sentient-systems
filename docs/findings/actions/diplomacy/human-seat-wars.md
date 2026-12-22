# Wars from a human seat

Status: open. In a running game with Gathering Storm, an agent in a human seat declared war on an AI, a city-state, another agent, and you while the agent was the local player. While you were the local player, only its war on a city-state acted.

When a war that an agent in a human seat declares takes effect, by who the local player is. How the game is hosted and how the agents' turns end is in [tuner/human-seats.md](../../tuner/human-seats.md), and the game calls are in [war-and-peace.md](war-and-peace.md).

## Questions

1. When does a peace that an agent proposes act, and who answers it?

## What we know now

Players 0, 1, and 2 were human, and you were player 0. No session was open before each declaration. Confirmed on Windows, 2026-12-22.

- **A war on a major civ needs the agent as the local player.** While you were the local player, `SentientSystems_DeclareWar` returned `ok` for an AI, an agent, and you, and none of the wars began.
- **The early close isn't the cause.** The action closes its session at once. A `DECLARE_SURPRISE_WAR` session left open for 3 s, while you were the local player, started no war either.
- **A war on a city-state needs no switch.** It goes out as a player operation, not a session, and began within 3 s while you were the local player.
- **It works during your turn and after it.** With the agent as the local player, each war began within 3 s in both.
- **A switch during your turn left your units alone.** The slot of each player that a switch left was set back to human at once. Your turn stayed active, and your 195 units and player 1's 37 kept their plots and moves.
- **The wars hold.** Player 1's five wars were still on at the start of the next turn, with every seat human.
- **City-states join in.** When an agent declared war on a major civ, `DiplomacyDeclareWar` fired for some city-states against that agent too.
- **You get a notification, and no leader screen.** `NOTIFICATION_DIPLOMACY_SESSION` said "has declared war on your civilization.", with the agent's name left out. The diplomacy views had the override in [between-human-seats.md](between-human-seats.md#method).

## Method

1. Load a save with agents in human seats, as [human-seat-saves.md](../../tuner/human-seat-saves.md#method) says. The agent must have met its targets and be at peace with them.
2. In `SentientSystemsCore_UI`, log `Events.DiplomacyDeclareWar`, `Events.DiplomacySessionClosed`, and `Events.LocalPlayerChanged`. On `LocalPlayerChanged`, set the slot of each other human player to `SS_TAKEN`, and call `Network.BroadcastPlayerInfo` for it.
3. Add the override in [between-human-seats.md](between-human-seats.md#method) to the two diplomacy views.
4. With player 0 as the local player, call `SentientSystems_DeclareWar(1, other)` for an AI, a city-state, an agent, and player 0. After 3 s, read `IsAtWarWith` and `FindOpenSessionID` for each.
5. End player 0's turn, and switch to player 1 with `PlayerManager.SetLocalPlayerAndObserver(1)` in `GameCore_Tuner`. After `Events.PlayerInfoChanged`, wait for 10 `Events.GameCoreEventPublishComplete` events, then repeat the calls.
6. End the agents' turns, switch back to player 0, and read the wars on the next turn.
7. During player 0's turn, print each unit's plot and moves. Switch to player 2, declare war, switch back, and print them again.

## Results

A game with 12 civs, on turns 96 and 97:

| War | Local player | Your turn | Result |
| --- | --- | --- | --- |
| 1 on AI 4 | 0 | Active | `ok`, and no war |
| 1 on city-state 12 | 0 | Active | `ok`, and at war |
| 1 on agent 2 | 0 | Active | `ok`, and no war |
| 1 on you | 0 | Active | `ok`, and no war |
| 1 on AI 5, with the session left open for 3 s | 0 | Active | No war |
| 1 on AI 4 | 1 | Over | `ok`, and at war |
| 1 on agent 2 | 1 | Over | `ok`, and at war |
| 1 on you | 1 | Over | `ok`, and at war |
| 1 on city-state 13 | 1 | Over | `ok`, and at war |
| 2 on AI 5 | 2 | Active | `ok`, and at war |
| 2 on you | 2 | Active | `ok`, and at war |

On turn 96, player 2's turn began again after it ended, and the round waited for a second end turn. [late-turn-ends.md](../../tuner/late-turn-ends.md) covers that.

Date checked: running game on Windows on 2026-12-22.
