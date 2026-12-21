# Diplomacy between two AIs

Status: confirmed. In two running games with Gathering Storm, AIs made deals and declared friendship with each other with no session and no statement that a Lua state could find.

Whether two AIs open diplomacy sessions with each other, and what a Lua state can see of them. This is question 5 of the [computer slot test](../../../design/agents/slot-type.md#computer-slot-test). How a session is read and answered is in [sessions.md](sessions.md).

## Questions

None open.

## What we know now

- **No statement goes between two AIs.** `Events.DiplomacyStatement` in `SentientSystemsCore_UI` sent statements only between an AI and player 0. Confirmed on Windows on 2026-11-13 and 2026-12-20:
  - Over turns 85 to 91 of one game, all 15 statements went from an AI to the player.
  - Over turns 96 to 105 of another game, all 22 statements went from an AI to the player. 21 were `MAKE_DEAL`, and one was `DIPLOMATIC_HIDDEN_AGENDA_WARNING`.
- **No session opens between two AIs.** `DiplomacyManager.FindOpenSessionID` found no open session for any pair of AIs, in 656 polls at each player's `Events.PlayerTurnActivated` and `PlayerTurnDeactivated` over turns 96 to 105. Confirmed on Windows on 2026-12-20.
- **The gameplay state can't look for sessions.** `DiplomacyManager` is `nil` in `GameCore_Tuner`. Confirmed on Windows on 2026-12-20.
- **AIs still agree with each other.** Over the same turns, with no statement and no open session between them. Confirmed on Windows on 2026-12-20:
  - `Events.DiplomacyDealEnacted` fired for players 10 and 7 on turn 102, and for players 2 and 8 on turn 104. Player 10 gained open borders from player 7, and player 2 gained open borders from player 8.
  - Players 6 and 10 went from `FRIENDLY` to `DECLARED_FRIEND` in `GetDiplomaticAI():GetDiplomaticStateIndex`.
  - `Events.DiplomacyDealExpired` fired for players 5 and 9, and for players 4 and 3.
- **The UI state sees the result of each agreement.** `Events.DiplomacyRelationshipChanged`, `DiplomacyDealEnacted`, `DiplomacyDealExpired`, `DiplomacyDeclareWar`, `DiplomacyMakePeace`, and `DiplomacyMeet` fire for pairs of players that don't include player 0. Confirmed on Windows on 2026-12-20.

  The third argument of `DiplomacyRelationshipChanged`, `-2041297249`, has no name from `DiplomacyManager.GetKeyName`, `DiplomaticActions`, or `DiplomaticStates`.

So an AI asks another AI and gets its answer inside the game, with no session that the core mod can read.

## Method

1. Add the listeners in step 1 of the [AI sessions method](sessions.md#method).
2. List each pair of met major civs without player 0. In `Events.PlayerTurnActivated` and `PlayerTurnDeactivated` handlers, call `FindOpenSessionID` for each pair.
3. Log `Events.DiplomacyRelationshipChanged`, `DiplomacyMeet`, `DiplomacyDeclareWar`, `DiplomacyMakePeace`, `DiplomacyDealEnacted`, `DiplomacyDealExpired`, and `DiplomacyIncomingDeal`.
4. At each turn start, print for each pair, in both directions, `GetDiplomaticAI():GetDiplomaticStateIndex`, `HasDelegationAt`, `HasEmbassyAt`, `HasOpenBordersFrom`, and `IsAtWarWith`.
5. End turns from `SentientSystemsCore_UI`. Answer each session with player 0 with `SentientSystems_RespondToDeal` or `SentientSystems_RespondToSession`.

## Results

A single-player game with Gathering Storm, in `SentientSystemsCore_UI`:

| Call | Result | Date |
| --- | --- | --- |
| End turns 85 to 90, with the closing listener | 15 statements, each from an AI to the player. No statement between two AIs | 2026-11-13 |

A second game, on turn 198, with 18 civs and 18 city-states. 10 pairs of AIs had met. None of the 38 met pairs of major civs had a delegation, an embassy, or open borders:

| Call | Result | Date |
| --- | --- | --- |
| End turns 198 to 205, with a poll at the turn start of players 0 and 63 | No statement between two AIs, and no open session for any pair of AIs. Player 13's state with player 10 went from `FRIENDLY` to `NEUTRAL` | 2026-12-20 |
| End turns 205 to 208, with a poll at each player's turn start and end | 228 polls, with no open session for any pair of AIs | 2026-12-20 |

A third game, on turn 96, with 12 civs and player 0 as Ambiorix. 38 pairs of AIs had met. 31 of the 98 met pairs of major civs, counted in each direction, had an embassy or open borders. Players 9 and 11 were allies, players 7 and 10 were declared friends, and three pairs of AIs were at war:

| Call | Result | Date |
| --- | --- | --- |
| End turns 96 to 105, with a poll at each player's turn start and end | 656 polls, with no open session for any pair of AIs. 22 statements, each from an AI to player 0 | 2026-12-20 |
| The same turns, with the event listeners | Deals enacted between 10 and 7, and between 2 and 8, each with new open borders. Players 6 and 10 became declared friends. Deals expired between 5 and 9, and between 4 and 3 | 2026-12-20 |

Date checked: running game on Windows on 2026-11-13 and 2026-12-20.
