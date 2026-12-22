# Empire choices from a human seat

Status: open. In a running game with Gathering Storm, an agent in a human seat set its policies, paid the unlock, and changed its government, both while you were the local player and while the agent was. Envoys and World Congress votes aren't tested.

Which of an agent's empire choices act from a human seat, by who the local player is. How the game is hosted and how the agents' turns end is in [tuner/human-seats.md](../tuner/human-seats.md), and the game calls are in [policies.md](policies.md).

## Questions

1. Do envoys and World Congress votes act for an agent, and does a session hold the round for it?
2. Does an agent's vote end your turn when you are the local player? `SentientSystems_VoteInCongress` also requests an end turn, which goes to the local player.
3. Can two agents vote on the same turn? The core mod keeps one `votedTurn` for every player.

## What we know now

Players 0, 1, and 2 were human, and you were player 0. Each change showed when the game was read 2 to 3 s after the call. Confirmed on Windows, 2026-12-22.

- **The three choices need no switch.** While you were the local player, `SentientSystems_SetPolicies`, `SentientSystems_UnlockPolicies`, and `SentientSystems_SetGovernment` each acted for an agent.
- **They act during the switch too.** With the agent as the local player, the unlock and the government change acted during your turn, and the policies acted after it.
- **The unlock takes the agent's gold.** Player 1 paid 55 gold, and player 2 paid 280. Each could then change its government on that turn.
- **The changes hold.** Policies set before the end of turn 105 were in their slots on turn 106. Player 1's government change on turn 105 brought 3 turns of anarchy, then Classical Republic on turn 108.
- **A government change opens the policies again.** Player 2 changed its policies on turn 105, then its government. `PolicyChangeMade()` went back to `false`, and a second policy change that turn acted.
- **The native AI left the slots alone.** Player 2's empty slot was still empty on turn 106. Player 1 had two empty slots after its anarchy.
- **Your units kept their plots and moves.** They matched before and after the calls on turn 105, and before and after the switch on turn 106. Player 1's did too.

## Method

1. Load a save with agents in human seats, as [human-seat-saves.md](../tuner/human-seat-saves.md#method) says. Add the override in [between-human-seats.md](diplomacy/between-human-seats.md#method).
2. For each agent, read `GetSlotPolicy`, `GetCurrentGovernment`, `PolicyChangeMade`, `GovernmentChangeMade`, `CivicCompletedThisTurn`, and `GetCostToUnlockPolicies` on `Players[id]:GetCulture()`, and its gold. Read them again 3 s after each call below.
3. To make the unlock payable on a turn with a civic completed, call `Players[id]:GetCulture():SetCivicCompletedThisTurn(false)` in `GameCore_Tuner`. Fill every slot first, because the unlock costs 0 while one is empty.
4. With player 0 as the local player, call `SentientSystems_UnlockPolicies(1)` in `SentientSystemsCore_UI`, then `SentientSystems_SetGovernment(1, type)`. Call `SentientSystems_SetPolicies(2, slots)`, with `slots` keyed from 0.
5. Switch to player 2 with the one-call switch in [tuner/human-seats.md](../tuner/human-seats.md#method). After `Events.LocalPlayerChanged`, repeat the calls for player 2.
6. End the round with the chain in [tuner/human-seats.md](../tuner/human-seats.md#method), and read the slots and governments on the next turns.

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
| Player 2 to Classical Republic | 106 | 2 | Active | Anarchy, still on at turn 108 |

On the round after turn 105, player 2's turn began again after it ended, and the round waited for a second end turn. [late-turn-ends.md](../tuner/late-turn-ends.md) covers that.

Date checked: running game on Windows on 2026-12-22.
