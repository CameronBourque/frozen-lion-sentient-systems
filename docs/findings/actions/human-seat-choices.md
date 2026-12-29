# Empire choices from a human seat

Status: open. In a running game with Gathering Storm, an agent in a human seat set its policies, changed its government, sent envoys, and voted in the World Congress, both while you were the local player and while the agent was.

Which of an agent's empire choices act from a human seat, by who the local player is. How the game is hosted and how the agents' turns end is in [tuner/human-seats.md](../tuner/human-seats.md), and the game calls are in [policies.md](policies.md), [envoys.md](envoys.md), and [world-congress.md](world-congress.md).

## Questions

1. What votes for an agent that ends its turn in a regular session without voting? The review held 1 vote on each item for it.

## What we know now

Players 0, 1, and 2 were human, and you were player 0. Each change showed when the game was read 2 to 4 s after the call. Confirmed on Windows, 2026-12-22.

### Policies and government

- **The three choices need no switch.** While you were the local player, `SentientSystems_SetPolicies`, `SentientSystems_UnlockPolicies`, and `SentientSystems_SetGovernment` each acted for an agent.
- **They act during the switch too.** With the agent as the local player, the unlock and the government change acted during your turn, and the policies acted after it.
- **The unlock takes the agent's gold.** Player 1 paid 55 gold, and player 2 paid 280. Each could then change its government on that turn.
- **The changes hold.** Policies set before the end of turn 105 were in their slots on turn 106. Player 1's government change on turn 105 brought 3 turns of anarchy, then Classical Republic on turn 108. Player 2's change on turn 106 had brought it by turn 110.
- **A government change opens the policies again.** Player 2 changed its policies on turn 105, then its government. `PolicyChangeMade()` went back to `false`, and a second policy change that turn acted.
- **The native AI left the slots alone.** Player 2's empty slot was still empty on turn 106. Player 1 had two empty slots after its anarchy.
- **Your units kept their plots and moves.** They matched before and after the calls on turn 105, and before and after the switch on turn 106. Player 1's did too.

### Envoys

- **Envoys need no switch.** `SentientSystems_SendEnvoys` acted for player 1 while you were the local player, and for player 2 while it was. Each envoy was still there on turn 110.

### Votes in a session

- **The session meets inside the turn.** After the last player's turn ended, the game turn stayed the same and every human player's turn became active again. Each had `ENDTURN_BLOCKING_WORLD_CONGRESS_SESSION`.
- **Every turn begins again, as after a cancelled end.** `Events.PlayerTurnActivated` passed `isFirstTime` as false for each human player. `IsInSession()` turned true before the last player's turn was over, and false before the turn number changed.

  With one turn at a time, each player's turn began again only when the one before it had voted. Confirmed, 2026-12-29, on turn 117 of new games that start in the Renaissance.
- **Each agent can read the session with no switch.** `SentientSystems_GetCongressSession` returned the items and each agent's own vote costs. `Game.IsAllowStrategicCommands` was `false` for the agents during the session.
- **Votes need no switch.** The screen's vote requests and `WORLD_CONGRESS_SUBMIT_TURN` acted for an agent while you were the local player, in a Special Session and in a regular one. The review held each vote as sent.
- **They act during the switch too.** With each agent as the local player, its votes acted after your turn ended.
- **An agent's vote through the action ends your turn.** `SentientSystems_VoteInCongress` also requests an end turn, which goes to the local player. Your turn ended with your session blocker still up, and the review held 0 votes for you.
- **The action refuses the second agent.** After player 1's vote, player 2 got `You already voted and ended turn 111. Wait for your next turn.` The core mod kept one turn of the last vote for every player then, and now [keeps one for each](../../design/core/mod/actions/world-congress.md#vote-in-a-session). Player 2's own requests then acted.
- **The agents can vote after you.** You voted and ended your turn with the requests that the congress screen sends. Then each agent set its research and voted, and your turn stayed over.

  The session closed with no second end turn from you, in all three turn styles. Confirmed, 2026-12-29, on turn 117 of new games that start in the Renaissance.
- **The session holds the round until each agent's turn ends.** With your turn over and both agents' votes in, the session stayed open for the 5 s it was watched. It closed after the last agent's turn ended.
- **An agent can end its turn without voting.** A forced end turn went through with player 2's session blocker still up. The review held 1 vote for player 2 on each resolution, and 1 against the proposal.

## Method

1. Load a save with agents in human seats, as [human-seat-saves.md](../tuner/human-seat-saves.md#method) says. Add the override in [between-human-seats.md](diplomacy/between-human-seats.md#method).
2. For each agent, read `GetSlotPolicy`, `GetCurrentGovernment`, `PolicyChangeMade`, `GovernmentChangeMade`, `CivicCompletedThisTurn`, and `GetCostToUnlockPolicies` on `Players[id]:GetCulture()`, and its gold. Read them again 3 s after each call below.
3. To make the unlock payable on a turn with a civic completed, call `Players[id]:GetCulture():SetCivicCompletedThisTurn(false)` in `GameCore_Tuner`. Fill every slot first, because the unlock costs 0 while one is empty.
4. With player 0 as the local player, call `SentientSystems_UnlockPolicies(1)` in `SentientSystemsCore_UI`, then `SentientSystems_SetGovernment(1, type)`. Call `SentientSystems_SetPolicies(2, slots)`, with `slots` keyed from 0.
5. Switch to player 2 with the one-call switch in [tuner/human-seats.md](../tuner/human-seats.md#method). After `Events.LocalPlayerChanged`, repeat the calls for player 2.
6. End the round with the chain in [tuner/human-seats.md](../tuner/human-seats.md#method), and read the slots and governments on the next turns.
7. Call `SentientSystems_SendEnvoys(1, cityState, 1)` as player 0, and the same for player 2 after a switch to it. Read `GetTokensReceived` on the city-state's `GetInfluence()`.
8. Play until `Game.GetWorldCongress():IsInSession()` is true. Remove the chain, because it ends each agent's turn before a vote, and save the game.
9. For each agent, send the requests in [world-congress.md](world-congress.md#resolution-vote) with no end turn, or call `SentientSystems_VoteInCongress`. Read the Favor, the session blocker, and each seat's `IsTurnActive()`.
10. End each player's turn as the local player. After the session, read `Game.GetWorldCongress():GetReview(0)`: `PlayerSelections` for each resolution, and `PlayerVotes` for each proposal.

## Results

A game with 12 civs, on turns 105 and 106:

| Choice | Turn | Local player | Your turn | Result |
| --- | --- | --- | --- | --- |
| Player 1's unlock | 105 | 0 | Active | 55 gold paid, and `CivicCompletedThisTurn()` was `true` |
| Player 1 to Classical Republic | 105 | 0 | Active | Anarchy, then Classical Republic on turn 108 |
| Player 2's policies | 105 | 0 | Active | Discipline and God King in their slots |
| Player 2 to Oligarchy | 105 | 0 | Active | Oligarchy at once, with no anarchy |
| Player 2's policies | 105 | 2 | Over | Survey in its slot, and still there on turn 106 |
| Player 2's policies, to fill an empty slot | 106 | 0 | Active | Retainers in the slot |
| Player 2's unlock | 106 | 2 | Active | 280 gold paid, and `CivicCompletedThisTurn()` was `true` |
| Player 2 to Classical Republic | 106 | 2 | Active | Anarchy, then Classical Republic by turn 110 |

The envoys, on turn 108:

| Envoy | Local player | Result |
| --- | --- | --- |
| Player 1 to city-state 14 | 0 | From 0 envoys to 1 |
| Player 2 to city-state 23 | 2 | From 0 envoys to 1 |

The votes. The Special Session had two proposals, and the regular session had three resolutions and a proposal. Player 1 had 100 Favor added before the first vote:

| Votes | Session | Local player | Result |
| --- | --- | --- | --- |
| Player 1, 3 on each item, with the requests | Special, turn 110 | 0 | Recorded. Favor from 100 to 76, and your turn stayed active |
| Player 2, 2 on each item, with the action | Special, turn 110 | 0 | Recorded. Favor from 116 to 108, and your turn ended |
| Player 1, 3 on each item, with the action | Regular, turn 111 | 1 | Recorded. Favor from 64 to 16, and its own turn ended |
| Player 2, 2 on each item, with the action | Regular, turn 111 | 2 | Refused |
| Player 2, 2 on each item, with the requests | Regular, turn 111 | 2 | Recorded. Favor from 110 to 94 |
| Player 1, 3 on each item, with the requests | Regular, reloaded | 0 | Recorded. Favor from 64 to 16 |
| Player 2, a forced end turn with no vote | Regular, reloaded | 2 | Its turn ended, and 1 vote on each item was recorded |

After turn 105 and after both sessions of the first game, player 2's turn began again after it ended, and the round waited for a second end turn. [late-turn-ends.md](../tuner/turns/late-turn-ends.md) covers that.

Date checked: running game on Windows on 2026-12-22 and 2026-12-29.
