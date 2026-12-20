# Computer slots

Status: open. Moving the human player to a computer player at its turn start held the native AI back for that player over two turns, in a running game on Windows. The reload, and a game with more than one computer player, are not tested yet.

Whether the native AI can be held back for one computer player, so an agent can play that civ in a single-player game where the tuner stays open. This is question 1 of the [computer slot test](../../design/agents/slot-type.md#computer-slot-test). Which slots are human after a host and after an autoplay is in [lua/slots.md](slots.md).

## Questions

1. Does the handler that moves the human player still hold the native AI back after a save, a quit to the main menu, and a load? If not, how is it added again on load?
2. While player 1 is the human player, does the native AI play player 0's units? Player 0's turn has ended by then, and its units weren't checked.
3. In a game with several computer players and city-states, do the players without the handler still play, and does the handler hold back two computer players in one turn?

## What we know now

- **One human player, and it can move.** The native AI plays every player that isn't the human player. `PlayerManager.SetLocalPlayerAndObserver(id)` in `GameCore_Tuner` makes that player the human player right away. The old one becomes a computer player. Confirmed, 2026-12-20:
  - `Players[id]:IsHuman()`, `Game.GetLocalPlayer()`, and each slot status change in the same call.
  - The new human player's slot is `SS_TAKEN`, and the old one's is `SS_COMPUTER`.
  - The tuner stays open.
- **The way that holds the native AI back.** A `GameEvents.PlayerTurnStarted` handler in `GameCore_Tuner` calls `SetLocalPlayerAndObserver` with the player whose turn starts, for player 0 and for the held-back player. Confirmed over turns 6 and 7, 2026-12-20:
  - On its turn, player 1 waited as the human player, with full moves, no research, and no production. Its units stayed on their tiles.
  - `UI.RequestAction(ActionTypes.ACTION_ENDTURN)` from `SentientSystemsCore_UI` ended player 1's turn, and the handler made player 0 the human player again on the next turn.
- **Turns in this game ran one player at a time.** During player 0's turn, `Players[1]:IsTurnActive()` was false. Confirmed in a game with two civs and no city-states, 2026-12-20.
- **Autoplay returns to a player of its choice.** With `SetTurns(1)`, `SetReturnAsPlayer(1)`, and `SetObserveAsPlayer(1)`, autoplay played one turn for both civs. Then player 1 was the human player, and player 0 was a computer player. Confirmed, 2026-12-20.
- **Changing the slot status in the UI state does nothing in game.** `PlayerConfigurations[1]:SetSlotStatus(SlotStatus.SS_TAKEN)` in `SentientSystemsCore_UI` made the UI state read player 1 as human. Confirmed, 2026-12-20:
  - `GameCore_Tuner` still read `SS_COMPUTER` and `IsHuman()` false.
  - On the next turn, the native AI founded a city and moved player 1's warrior.
- **Taking moves at the turn start doesn't stop the native AI.** `UnitManager.FinishMoves` on each of player 1's units, in a `GameEvents.PlayerTurnStarted` handler, ran on turns 4 and 5. Player 1's warrior still moved one tile each turn. Confirmed, 2026-12-20.
- **No call turns the native AI off for a player.** No AI object has such a function, in the game's Lua or in a running game. Confirmed, 2026-12-20:
  - In `GameCore_Tuner`, the player has `GetAi_Diplomacy`, `GetAi_Military`, and `GetAi_Religion`.
  - `GetAi_Military()` has `AllowUnitConstruction`, `PrepareForWarWith`, `SetRival`, and functions for scripted operations. `GetAi_Diplomacy()` has `AdjustBaseDiplomacy` and `SetTradeWithHuman`. `GetAi_Religion()` has `SetFavoredReligion`.
  - In `SentientSystemsCore_UI`, `GetGrandStrategicAI()` and `GetDiplomaticAI()` have only reads. `GetGrandStrategicAI()` is `nil` in `GameCore_Tuner`.
  - The base game and DLC Lua call only `GetDiplomaticAI():GetDiplomaticStateIndex`, `GetDiplomaticAI():GetDiplomaticScore`, and `GetCityAI():GetBuildRecommendations`.
- **Autoplay acts on the whole game.** `AutoplayManager` has `SetActive`, `SetTurns`, `SetReturnAsPlayer`, `SetObserveAsPlayer`, `SetDisableAssertsForAutoplay`, and their getters. None takes the player to give to the AI. Confirmed, 2026-12-20.

  The game's Lua calls them only in `Automation_DailySmokeTest.lua`, `Automation_NarrationManager.lua`, and `Automation_StandardTests.lua`.
- **AI data is keyed by leader, not by player.** `AiLists` rows key on `LeaderType` or `AgendaType` and set what the AI prefers. `TriggeredBehaviorTrees` rows key on `AIEvent`, with no player or leader column.

  So data reaches one civ only through its leader, and changes what its AI prefers, not whether it acts. From `Base/Assets/Gameplay/Data/Schema/01_GameplaySchema.sql`, 2026-12-20.

## Method

To list the functions on an object, print each key of the object and of `getmetatable(obj).__index`, from `GameCore_Tuner` and from `SentientSystemsCore_UI`. `rawget` is `nil` in `GameCore_Tuner`.

List `Players[1]`, one of its units, its unit and city lists, each AI object, `PlayerConfigurations[1]`, `AutoplayManager`, `PlayerManager`, `UnitManager`, and `Game`.

To check a player, print from `GameCore_Tuner` its `IsHuman()`, slot status, `IsTurnActive()`, researching tech, each unit's type, tile, and moves, and each city's `GetBuildQueue():CurrentlyBuilding()`.

End a turn with `UI.RequestAction(ActionTypes.ACTION_ENDTURN)` from `SentientSystemsCore_UI`, and wait 8 s.

To hold back player 1, run this in `GameCore_Tuner`, then end the turn twice and check player 1 after each end:

```lua
SSProbeSeat = function(playerID)
	if playerID == 0 or playerID == 1 then
		PlayerManager.SetLocalPlayerAndObserver(playerID)
	end
end
GameEvents.PlayerTurnStarted.Add(SSProbeSeat)
```

To test a reload, save the game, run `Events.ExitToMainMenu()`, and load the save. Repeat the two-turn check without adding the handler again. If the native AI moves player 1, add the handler on load and repeat the check.

## Results

Each candidate ran on player 1, Kristina, in a game with player 0 as the human player, two civs, and no city-states.

| Candidate | Turns | Player 1 after | Held back |
| --- | --- | --- | --- |
| `SetSlotStatus(SS_TAKEN)` in `SentientSystemsCore_UI` | 1 to 2 | Founded Stockholm, moved its warrior | No |
| Autoplay with `SetReturnAsPlayer(1)` and `SetObserveAsPlayer(1)` | 2 to 3 | Played by the AI, then the human player | No. It moves the human player |
| `UnitManager.FinishMoves` at its turn start | 4 to 6 | Warrior moved from (5,12) to (5,14) | No |
| `SetLocalPlayerAndObserver` at each turn start | 6 to 8 | Warrior stayed at (5,14), builder at (7,12), no research or production picked | Yes |

Date checked: running game on Windows on 2026-12-20, and the game files on 2026-12-20.
