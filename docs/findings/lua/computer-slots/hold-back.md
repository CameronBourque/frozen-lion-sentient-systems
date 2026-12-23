# Holding back the native AI

Status: open. Moving the human player to each held-back computer player at its turn start held the native AI back for two players, before and after a reload, in a running game on Windows.

Why some units still move when a held-back turn ends is a guess. Late in a game, some switches stall the game for minutes, for a reason not yet known.

Whether the native AI can be held back for one computer player, so an agent can play that civ in a single-player game where the tuner stays open. This is question 1 of the [computer slot test](../../../design/agents/slot-type.md#computer-slot-test). Part of [computer slots](README.md).

Which slots are human after a host and after an autoplay is in [lua/slots.md](../slots.md).

## Questions

1. Does a unit keep a move order from an earlier turn, and carry it out when its player's held-back turn ends? While each player held the human player, its units waited with full moves. Some moved one tile after its turn ended. See the results.
2. What loads from a save made while a held-back player is the human player, such as an autosave?
3. Why did the game freeze at player 0's turn start on turn 109 of the third game? It was a stall. Late in a game, some switches stall the game for 9 to 21 minutes, and the rest pause it for seconds.

   With no switch, the same turns don't pause. The stall is outside the UI Lua, and its cause isn't known. See [switch-stalls.md](switch-stalls.md#what-we-know-now).

   In the fourth game, opening a leader screen after the switches froze or crashed the game. In a later game, a handler that refreshes the leader screen at each switch fixed it. See [second-person.md](second-person.md#what-we-know-now).

## What we know now

- **One human player, and it can move.** The native AI plays every player that isn't the human player. `PlayerManager.SetLocalPlayerAndObserver(id)` in `GameCore_Tuner` makes that player the human player right away. The old one becomes a computer player. Confirmed, 2026-12-20:
  - `Players[id]:IsHuman()`, `Game.GetLocalPlayer()`, and each slot status change in the same call.
  - The new human player's slot is `SS_TAKEN`, and the old one's is `SS_COMPUTER`.
  - The tuner stays open.
- **The way that holds the native AI back.** A `GameEvents.PlayerTurnStarted` handler in `GameCore_Tuner` calls `SetLocalPlayerAndObserver` with the player whose turn starts, for player 0 and for each held-back player. Confirmed, 2026-12-20:
  - On its turn, each held-back player waited as the human player, with full moves. Its units didn't move while it waited.
  - `UI.RequestAction(ActionTypes.ACTION_ENDTURN)` from `SentientSystemsCore_UI` ended its turn. The next held-back player then got the human player, and player 0 got it back on the next turn.
  - Computer players without the handler kept playing between the held-back players.
- **Each switch of the human player throws a UI error.** In the third game, `UnitFlagManager.lua:1364: attempt to index a nil value`, from `UpdateIconStack` in `OnUnitVisibilityChanged`, fired before each turn start of player 0 and of player 1.

  The turns went on after each error. It also fires with no switch, as [switch-stalls.md](switch-stalls.md#what-we-know-now) shows. Confirmed, 2026-12-20.
- **A reload drops the handler.** After a load, the handler was `nil`, the held-back players were `SS_COMPUTER`, and the native AI played them again. The same handler, added again after the load, held them back. Confirmed, one load, 2026-12-20.
- **Turns ran one player at a time.** During player 0's turn, no other player's `IsTurnActive()` was true. Confirmed in a game with 18 civs and 18 city-states, 2026-12-20.
- **Autoplay returns to a player of its choice.** With `SetTurns(1)`, `SetReturnAsPlayer(1)`, and `SetObserveAsPlayer(1)`, autoplay played one turn for every civ. Then player 1 was the human player, and player 0 was a computer player. Confirmed, 2026-12-20.
- **The slot status alone does nothing in game.** After `PlayerConfigurations[1]:SetSlotStatus(SlotStatus.SS_TAKEN)` in `SentientSystemsCore_UI`, `GameCore_Tuner` still read `SS_COMPUTER`, and the native AI played player 1. Confirmed, 2026-12-20.

  With `Network.BroadcastPlayerInfo(1)` after it, the seat is human. See [local-human-seats.md](../../tuner/local-human-seats.md#what-we-know-now).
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

End a turn with `UI.RequestAction(ActionTypes.ACTION_ENDTURN)` from `SentientSystemsCore_UI`, and wait 10 s. Check the players after each end, while each held-back player has the human player, and once player 0 has it again.

To hold back players 2 and 13, run this in `GameCore_Tuner`:

```lua
local seats = { [0] = true, [2] = true, [13] = true }
SSProbeSeat = function(playerID)
	if seats[playerID] then
		PlayerManager.SetLocalPlayerAndObserver(playerID)
	end
end
GameEvents.PlayerTurnStarted.Add(SSProbeSeat)
```

To test a reload, save the game, quit to the main menu, and load the save. Print `SSProbeSeat`, then end a turn and check the held-back players. Add the handler again, and repeat the check.

## Results

The first game had player 0 as the human player, two civs, and no city-states. Each candidate ran on player 1, Kristina.

| Candidate | Turns | Player 1 after | Held back |
| --- | --- | --- | --- |
| `SetSlotStatus(SS_TAKEN)` in `SentientSystemsCore_UI` | 1 to 2 | Founded Stockholm, moved its warrior | No |
| Autoplay with `SetReturnAsPlayer(1)` and `SetObserveAsPlayer(1)` | 2 to 3 | Played by the AI, then the human player | No. It moves the human player |
| `UnitManager.FinishMoves` at its turn start | 4 to 6 | Warrior moved from (5,12) to (5,14) | No |
| `SetLocalPlayerAndObserver` at each turn start | 6 to 8 | Warrior stayed at (5,14), builder at (7,12), no research or production picked | Yes |

The second game was on turn 198, with player 0 as the human player, 18 civs, and 18 city-states. The handler held back players 2, Theodora, and 13, Alexander. Players 3, 15, and 26 were the controls.

| Run | Turns | Players 2 and 13 | Controls | Player 0 |
| --- | --- | --- | --- | --- |
| Handler | 198 to 200 | Each waited with full moves. Player 2's warrior moved from (74,56) to (74,55) after its turn 198 ended | Players 3 and 15 moved scouts and warriors. Player 26 didn't move | Archers, ironclads, and admirals stayed put. Builders and traders with moves moved on turn 199 |
| After the load, no handler | 198 to 199 | Player 13's warrior moved from (34,21) to (35,19). Player 2's warrior moved from (74,56) to (74,55) | Players 3 and 15 moved. Player 26 didn't move | Not compared |
| After the load, handler added again | 199 to 200 | Each waited with full moves. Player 2's warrior moved from (74,55) to (74,54) after its turn ended | Players 3 and 15 moved. Player 26 didn't move | Not compared |

During each held-back turn, no unit of players 2 or 13 had `HasPendingOperations()` true.

The third game was on turn 106, with player 0 as the human player, Ambiorix, and 12 civs. The handler held back player 1, Poundmaker. A probe sent a status request to `SentientSystemsCore_UI` every 2 s, answered each leader screen, and ended each turn 4 s after it started.

| Turns | Player 1 | Result |
| --- | --- | --- |
| 106 to 108 | Waited as the human player on each turn. Accepted a deal from player 5 and an embassy from player 6 | 9 `UnitFlagManager.lua` errors, one before each turn start of player 0 and player 1 |
| 109 | None | `Lua.log` ended with player 0's `PlayerTurnActivated` on turn 109. The next status request never began, the tuner stopped replying, and the game froze |

The fourth game was the third game's save on turn 96, during the [deals test](../../actions/diplomacy/between-held-back-players.md). Each run loaded the save again. Player 0 opened leader screens by hand on turn 97, after one round of switches.

The core mod closes a leader screen that player 0 opens with no session, because it counts every human player as an agent player. Runs marked "closing off" replaced `SentientSystems_ClosePopups` with an empty function first.

| Run | Held back | Before the click | Click | Result |
| --- | --- | --- | --- | --- |
| 1 | Players 1 and 2 | A deal from player 1 waited in an open session. `Events.DiplomacyStatement` and `LocalPlayerTurnBegin` fired from Lua | Player 1's leader screen | The game froze |
| 2 | Players 1 and 2 | `LocalPlayerTurnBegin` fired from Lua. No session open | Player 2's leader screen, then player 1's | Player 2's opened, and its buttons showed enabled. Player 1's froze the game |
| 3 | None | Nothing | Player 1's leader screen | It opened, and the core mod closed it at once |
| 3 | None | Closing off | Player 1's leader screen | It opened, and a deal proposed through it worked |
| 4 | Players 1 and 2 | Closing off, and the deal from run 3 | None | `Lua.log` ended at `AGENT_TURN 1 96`, after the `UnitFlagManager.lua` error, and the game froze |
| 5 | Player 2 | Closing off. `LocalPlayerTurnBegin` fired from Lua | Player 2's leader screen | It opened, and its buttons didn't respond |
| 5 | Player 2 | The same, and a deal from player 0 waited in an open session with player 2 | Player 2's leader screen | The game crashed |

`Lua.log` was empty while the game hung, and the runs that froze were not read after a restart.

The fifth game loaded the same save, and stalled at the same point on turn 109, after a natural disaster popup. It answered again after about 9 minutes. See [switch-stalls.md](switch-stalls.md).

Date checked: running game on Windows on 2026-12-20 and 2026-12-21, and the game files on 2026-12-20.
