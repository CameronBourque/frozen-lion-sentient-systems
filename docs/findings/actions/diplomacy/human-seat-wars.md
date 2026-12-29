# War and peace from a human seat

Status: confirmed. In a running game with Gathering Storm, an agent in a human seat declared war on an AI, a city-state, another agent, and you, with no switch to it, when the war went out as a player operation.

Its peace with a major civ, and a war sent as a session, acted only while the agent was the local player.

When a war or a peace from an agent in a human seat takes effect, by who the local player is, and who answers the peace. How the game is hosted and how the agents' turns end is in [tuner/human-seats.md](../../tuner/human-seats.md), and the game calls are in [war-and-peace.md](war-and-peace.md).

## Questions

None open.

## What we know now

Players 0, 1, and 2 were human, and you were player 0. No session was open before each call. Confirmed on Windows, 2026-12-22, except where another date is given.

### War

- **The player operation needs no switch.** `UI.RequestPlayerOperation` with `DIPLOMACY_DECLARE_WAR` began player 1's wars on an AI, an agent, and you while you were the local player and your turn was active. No session or leader screen opened. Confirmed on 2026-12-29.
- **It matches a normal surprise war.** Each war gave the target 150 grievances, as your own war through a session did, and city-states joined in. Confirmed on 2026-12-29.
- **The agent can attack in the same turn.** Player 1's crossbowman hit your unit for 17 damage. Its attacks on the AI and the other agent were refused, because it [couldn't see the tiles](../../tuner/agent-reads.md#visibility). Confirmed on 2026-12-29.
- **A session needs the agent as the local player.** `SentientSystems_DeclareWar` sent a session then. While you were the local player, it returned `ok` for an AI, an agent, and you, and none of the wars began.
- **The early close isn't the cause.** The action closed its session at once. A `DECLARE_SURPRISE_WAR` session left open for 3 s, while you were the local player, started no war either.
- **A war on a city-state needs no switch.** It already went out as a player operation, and began within 3 s while you were the local player.
- **A session works during your turn and after it.** With the agent as the local player, each war began within 3 s in both.
- **A switch during your turn left your units alone.** The slot of each player that a switch left was set back to human at once. Your turn stayed active, and your 195 units and player 1's 37 kept their plots and moves.
- **The wars hold.** Player 1's five wars were still on at the start of the next turn, with every seat human. The three from the player operation were too, on 2026-12-29.
- **City-states join in.** When an agent declared war on a major civ, `DiplomacyDeclareWar` fired for some city-states against that agent too.
- **You get a notification, and no leader screen.** From a session, `NOTIFICATION_DIPLOMACY_SESSION` said "has declared war on your civilization.", with the agent's name left out. The diplomacy views had the override in [between-human-seats.md](between-human-seats.md#method).
- **The operation's notification leaves out the name too.** `NOTIFICATION_DECLARE_WAR` said " have declared war on" and your name. The other agent's list got one for each war it was in. Confirmed on 2026-12-29.

### Peace

- **Peace with a major civ needs the agent as the local player.** While you were the local player, `SentientSystems_ProposePeace` returned `ok` for an AI, an agent, and you, and no deal was sent.
- **Peace with a city-state needs no switch.** It began within 3 s while you were the local player.
- **An AI answers at once.** AI 4 accepted during your turn, and AI 5 refused after it, each within 3 s.
- **You and another agent answer like any other deal.** The proposal stays pending after its session closes. The receiver calls `DealManager.ViewPendingDeal` as the local player, then `SentientSystems_RespondToDeal`.
- **It waits past your turn.** Player 2's proposal, sent after your turn ended, was still pending on your next turn.
- **Accepting ends the war within 3 s.** Refusing leaves it on. When you accepted player 1's peace, three city-states made peace with player 1 too.
- **The game allows peace 8 turns after the war.** Wars from turns 96 and 97 could end on turn 105, and all of them were still on then.

## Method

1. Load a save with agents in human seats, as [human-seat-saves.md](../../tuner/human-seat-saves.md#method) says. The agent must have met its targets and be at peace with them.
2. In `SentientSystemsCore_UI`, log `Events.DiplomacyDeclareWar`, `Events.DiplomacySessionClosed`, and `Events.LocalPlayerChanged`. On `LocalPlayerChanged`, set the slot of each other human player to `SS_TAKEN`, and call `Network.BroadcastPlayerInfo` for it.
3. Add the override in [between-human-seats.md](between-human-seats.md#method) to the two diplomacy views.
4. With player 0 as the local player, send `DiplomacyManager.RequestSession(1, other, "DECLARE_SURPRISE_WAR")` and `CloseSession` for an AI, an agent, and player 0, and `SentientSystems_DeclareWar(1, other)` for a city-state. After 3 s, read `IsAtWarWith` and `FindOpenSessionID` for each.
5. End player 0's turn, and switch to player 1 with `PlayerManager.SetLocalPlayerAndObserver(1)` in `GameCore_Tuner`. After `Events.PlayerInfoChanged`, wait for 10 `Events.GameCoreEventPublishComplete` events, then repeat the calls.
6. End the agents' turns, switch back to player 0, and read the wars on the next turn.
7. During player 0's turn, print each unit's plot and moves. Switch to player 2, declare war, switch back, and print them again.
8. Play to turn 105 with the chain in [tuner/human-seats.md](../../tuner/human-seats.md#method). Check that `IsDiplomaticActionValid("DIPLOACTION_MAKE_PEACE", other, true)` is true for each war.
9. Repeat steps 4 to 7 with `SentientSystems_ProposePeace`. Switch with the one-call switch in [tuner/human-seats.md](../../tuner/human-seats.md#method), so that no native AI answers for a player.
10. For each pending proposal, switch to its receiver. Call `DealManager.ViewPendingDeal(receiver, sender)`, then `SentientSystems_RespondToDeal`.
11. For the player operation, load the save again. With player 0 as the local player, send `DIPLOMACY_DECLARE_WAR` as [war-and-peace.md](war-and-peace.md#declaring-war) shows, from player 1. Read `IsAtWarWith`, `GetGrievancesAgainst`, and player 0's notifications 3 s after each.
12. In `GameCore_Tuner`, create a crossbowman for player 1 next to a unit of each target, and attack with `SentientSystems_UnitAction`. End the round, and read the wars again.

## Results

A game with 12 civs. The wars, on turns 96 and 97, with each war on a major civ sent as a session:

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

The wars sent as a player operation, on turn 96 of the same save, with you as the local player and your turn active, on 2026-12-29:

| War | Result after 3 s | Next turn |
| --- | --- | --- |
| 1 on AI 4 | At war, 150 grievances, and one city-state against player 1 | Still at war |
| 1 on agent 2 | At war, and 150 grievances | Still at war |
| 1 on you | At war, 150 grievances, and three city-states against player 1 | Still at war |
| You on AI 5, as a session, to compare | At war, 150 grievances, and one city-state against you | Not read |

On turn 97, the operation also began your war on AI 6, though `IsDiplomaticActionValid` had returned false for it. The leader screen stayed hidden.

The peace proposals, on turns 105 and 106:

| Peace | Local player | Your turn | Result |
| --- | --- | --- | --- |
| 1 to AI 4, to agent 2, and to you | 0 | Active | `ok` for each, and nothing pending |
| 1 to city-state 12 | 0 | Active | At peace |
| 1 to AI 4 | 1 | Active | `AI_ACCEPT_DEAL`, and at peace |
| 1 to agent 2 | 1 | Active | Pending. Player 2 accepted it after your turn, and they were at peace |
| 1 to you | 1 | Active | Pending. You accepted it, and were at peace |
| 1 to city-state 13 | 1 | Active | At peace |
| 2 to AI 5 | 2 | Over | `AI_REFUSE_DEAL`, and still at war |
| 2 to you | 2 | Over | Pending on your next turn. You refused it, and were still at war |

On turn 96, player 2's turn began again after it ended, and on turn 105 player 1's did. Each round waited for a second end turn. [late-turn-ends.md](../../tuner/turns/late-turn-ends.md) covers that.

Date checked: running game on Windows on 2026-12-22 and 2026-12-29.
