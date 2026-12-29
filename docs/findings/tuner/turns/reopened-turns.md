# Turns that begin again

Status: open. The game's events don't say why your turn began again. The turn panel shows your cancel, and your units show a move that stopped short. With both, the mod ends your turn again only after an agent's order.

How to tell why your turn began again after you ended it, and what the agent players mod's rule does in a running game. Which orders begin it again is in [early-turn-end.md](early-turn-end.md#orders-after-the-end).

## Questions

1. Does the rule hold in a Special Session of the World Congress, late in a game, and with agents that a model plays? Scripts gave every order here, on early turns.

## What we know now

### Your cancel and an agent's order

Confirmed on Windows, 2026-12-29, on turn 1 of new hosted games with simultaneous turns, one with the standard rules and one with Gathering Storm:

- **The events can't tell them apart.** A cancel and an agent's order each fired `LocalPlayerTurnUnready`, then `PlayerTurnActivated` with `isFirstTime` false.
- **Only your cancel comes from the turn panel.** `DoEndTurn` in `ActionPanel.lua` is the only code in the game's UI files that sends `ACTION_UNREADYTURN`. Confirmed in files.
- **A script that replaces the panel's sees the request.** It includes the script it replaces and wraps `UI`. It also ran in place of Expansion 2's replacement, and the panel drew and worked as before.
- **Each cancel logged one request.** A click on the turn button and the Enter key did, about 0.1 s before the turn began again. None of the agents' orders logged one.
- **A cancel right before an order counts.** The request was logged, and the turn began again once.
- **A click right after an order isn't a cancel.** Your turn is active again from `LocalPlayerTurnUnready`, about 0.07 s before `PlayerTurnActivated`, so the panel sends no `ACTION_UNREADYTURN`.

### Your turn ended again by the mod

Confirmed on Windows, 2026-12-29, in new hosted games with simultaneous turns, with [the rule](../../../design/agents/turn-loop/turn-ends.md#your-turn) in the installed mod:

- **Your turn is over again about 0.05 s after an agent's order began it.** Three orders, 0.8 s apart, each did so. It worked with the standard rules and with Gathering Storm.
- **A cancel keeps it active.** So did a cancel with an agent's order right behind it.
- **An `ACTION_UNREADYTURN` from another script keeps it active.** No agent had acted since the end turn, as when a queued move stops short.
- **The round ends with no second end turn from you.** Turns 1 to 4 each ended once both agents had ended theirs, and no turn was skipped.
- **Orders close together are safe.** After 30 orders in 1.6 s, your turn began again once. An order sent right behind the mod's end turn didn't begin it again.

### The other turn styles

Confirmed on Windows, 2026-12-29, with the mod's rule, in new hosted games with Gathering Storm:

- **Dynamic works as simultaneous does at peace.** Each agent's order made your turn active again, and the mod ended it. From the turn after agent 1 declared war on you, no order of either agent did so.
- **One at a time, an agent's order leaves your turn over.** You can't cancel either: `CanUnreadyTurn()` was false while an agent played.
- **Each round ended with one end turn from you.** That was 3 rounds one at a time, and 3 dynamic ones, the last with agent 1 waiting for its turn because of the war.

### A queued move that stops short

Confirmed on Windows, 2026-12-29, with the mod's rule and simultaneous turns, with your units sent toward hidden water:

- **Your turn stays active.** On turn 6, a settler's route broke as your turn ended. The game made the turn active again, and the mod left it.
- **The broken move is gone by then.** At `PlayerTurnActivated`, `GetQueuedDestination` gave `nil` for the unit, which stood short of its destination with both moves left. A unit that was still on its way kept its destination.
- **An order at the same moment changes nothing.** Agent 1's order went out right behind your end turn on turns 1 to 8. Your turn stayed active on turns 6 and 7, when a route broke, and was ended again on the others.
- **It never loops.** After your next end turn, the mod ended your turn again for each order.

## Method

To tell a cancel from an order:

1. In a test mod, add a `ReplaceUIScript` action with the `LuaContext` `ActionPanel` and a `LoadOrder` of 1000. Start its script with this:

	```lua
	if Modding.IsModActive("4873eb62-8ccc-4574-b784-dda455e74e68") then
		include("ActionPanel_Expansion2")
	elseif Modding.IsModActive("1B28771A-C749-434B-9053-D1380C553DE9") then
		include("ActionPanel_Expansion1")
	else
		include("ActionPanel")
	end

	local GameUI = UI
	UI = setmetatable({ RequestAction = function(action, ...)
		if action == ActionTypes.ACTION_UNREADYTURN then print("cancel") end
		return GameUI.RequestAction(action, ...)
	end }, { __index = GameUI })
	```

2. In the same script, log `PlayerTurnActivated`, `PlayerTurnDeactivated`, and `LocalPlayerTurnUnready`.
3. Host a game with two agents. End your turn with Shift and Enter, and cancel it with a click on the turn button, then with Enter.
4. End your turn again, and set an agent's research from `SentientSystemsCore_UI`. Then send the order and call `OnEndTurnClicked()` in `ActionPanel` right after each other, in both orders.

To check the mod's rule:

1. Host a game with two agents marked in the lobby, in the turn style to test. Log the events of step 2 above in `SentientSystemsCore_UI`.
2. End your turn with `UI.RequestAction(ActionTypes.ACTION_ENDTURN, { REASON = "UserForced" })` in `ActionPanel`, so that the mod's panel script sees it.
3. Set an agent's research from `SentientSystemsCore_UI`, and read `Players[0]:IsTurnActive()` about 1 s later. End the agents' turns with `SentientSystems_EndTurn(playerID, true)`, and check that the next turn begins.
4. For a war with dynamic turns, call `DeclareWarOn` from agent 1's diplomacy in `GameCore_Tuner`, and play two more rounds.
5. For a move that stops short, send your units toward unrevealed water, as [move-routes.md](../../actions/move-routes.md#method) says. End each turn, with an agent's order right behind it.
6. At each `PlayerTurnActivated`, print each unit's `GetQueuedDestination`, plot, and moves left.

## Results

What logged a cancel, with player 0's turn over:

| What happened | Requests logged | Turn active again |
| --- | --- | --- |
| A click on the turn button | One | Yes |
| The Enter key | One | Yes |
| Player 1's research | None | Yes |
| A cancel, then player 1's research | One | Yes, once |
| Player 1's research, then a click | None | Yes, once |

The queued moves, with agent 1's order right behind each of your end turns:

| Turn | Your units | Your turn |
| --- | --- | --- |
| 1 and 2 | No queued move | Ended again |
| 3 to 5 | Both on their way | Ended again |
| 6 | The settler's route broke | Stayed active |
| 7 | The warrior's route broke | Stayed active |
| 8 | No queued move | Ended again |

Date checked: running game on Windows on 2026-12-29.
