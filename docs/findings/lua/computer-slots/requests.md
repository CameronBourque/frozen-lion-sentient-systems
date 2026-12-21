# Requests for a held-back player

Status: open. The core mod's unit, city, and empire requests acted for a held-back player during its turn, and not during player 0's turn, in a running game on Windows.

Which of the core mod's requests act for a computer player whose native AI is held back, such as an agent in a computer slot. This is question 2 of the [computer slot test](../../../design/agents/slot-type.md#computer-slot-test). Part of [computer slots](README.md).

During its turn, the held-back player is the local player, as [hold-back.md](hold-back.md#what-we-know-now) describes.

## Questions

1. Does a policy change act for a held-back player outside its turn? Its AI filled the slots first, so the test was refused by the once-a-turn rule.
2. Which of the core mod's actions assume the local player, and need a fix to act for any player?

## What we know now

- **Unit and city requests act for a held-back player during its turn.** While player 1 held the human player, `SentientSystems_MoveUnit`, `SentientSystems_SetProduction`, and `SentientSystems_Purchase` from `SentientSystemsCore_UI` each acted for it, as for player 0. Confirmed, 2026-12-20.
- **During player 0's turn, they don't act for a held-back player.** For player 1, while player 0 held the human player, `Lua.log` had no errors. Confirmed, 2026-12-20:
  - The move failed with `The game won't start that move.`
  - The purchase failed with `This city can't buy UNIT_SLINGER with gold now.`
  - The production returned `ok`, but the city still built nothing at player 1's next turn start. The game dropped the request with no failure.
- **Empire requests act for a held-back player during its turn too.** While player 1 held the human player, `SentientSystems_SetResearch`, `SentientSystems_SetCivic`, `SentientSystems_SetPolicies`, and `SentientSystems_EndTurn` each acted for it. Confirmed, 2026-12-20.
- **During player 0's turn, research and civics are dropped, and the end turn ends player 0's turn.** For player 1, while player 0 held the human player. Confirmed, 2026-12-20:
  - Research and civic each returned `ok`, and neither was set at player 1's next turn start.
  - `SentientSystems_EndTurn(1, true)` returned `ok` and ended player 0's turn, because `UI.RequestAction` ends the local player's turn.
  - `Game.IsAllowStrategicCommands(1)` was true, so the policy action's turn check let the request through.
- **A computer player's AI fills new policy slots at once.** When the tuner gave player 1 Code of Laws during player 0's turn, its AI slotted Discipline, God King, and Survey in the same call, and `PolicyChangeMade()` was true until turn 3. Confirmed, 2026-12-20.

## Method

Hold back player 1 with the handler in [hold-back.md](hold-back.md#method), and check a player the way it does.

To test a request for a held-back player, call the core mod's action from `SentientSystemsCore_UI`, such as `SentientSystems_MoveUnit(1, unitID, x, y)`. Call it once during player 0's turn and once during player 1's held-back turn, and check the player from `GameCore_Tuner` 3 s later.

## Results

The game was on turn 1, with player 0 as the human player, Poundmaker, and player 1 as Barbarossa, with two civs and no city-states. Each player got a city from `GetCities():Create` on its settler's tile, and 1,000 gold. The handler held back player 1.

| Request | Player 1 during player 0's turn | Player 0 on its turn | Player 1 during its held-back turn |
| --- | --- | --- | --- |
| Move the warrior one tile | Failed: `The game won't start that move.` | Moved from (20,16) to (19,16) | Moved from (10,12) to (9,12) |
| Build a warrior | `ok`, but nothing in production | Building a warrior | Building a warrior |
| Buy a slinger with gold | Failed: `This city can't buy UNIT_SLINGER with gold now.` | Bought, 65 gold | Bought, 65 gold |

In the same game, on turns 2 and 3, the tuner gave each player Code of Laws with `SetCivic(0, true)`.

| Request | Player 1 during player 0's turn | Player 0 on its turn | Player 1 during its held-back turn |
| --- | --- | --- | --- |
| Research Mining | `ok`, but nothing researched | Researching Mining | Researching Mining |
| Civic Craftsmanship | `ok`, but nothing progressing | `ok` and nothing on turn 2, right after the grant. Progressing on turn 3 | Progressing Craftsmanship |
| Discipline and Urban Planning | Failed: `You changed policies this turn already.`, after the AI's fill | Both slotted | Slotted on turn 3, after `SetCivicCompletedThisTurn(true)` |
| End turn with force | `ok`, and player 0's turn ended | Turn ended | Turn ended, and player 0 got the human player back |

Date checked: running game on Windows on 2026-12-20.
