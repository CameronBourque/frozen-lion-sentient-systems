# Ending your turn before an agent

Status: open. The round waits for every agent in a human seat, and nothing of yours is lost. Each order that an agent gives after you end your turn makes your turn active again, so the round can wait for you too.

What happens when you and the agents end your turns in a different order. How an agent's turn ends is in [human-seats.md](human-seats.md#what-we-know-now).

## Questions

1. Which player's turn do an agent's policies, envoys, and World Congress votes make active again? The test covered production, purchases, research, civics, and two unit orders.

## What we know now

Players 0, 1, and 2 were human, player 0 was the local player, and the agents got their orders through the tuner. Confirmed on Windows, 2026-12-22.

### You end first

- **The round waits.** With player 0's turn over and an agent's turn active, the turn number stayed the same, every seat stayed human, and no native AI played.
- **Ending your turn runs your units' queued moves.** Player 0's traders moved as its turn ended.
- **You can cancel the end.** `Players[0]:CanUnreadyTurn()` was true, and `UI.RequestAction(ActionTypes.ACTION_UNREADYTURN)` made the turn active again. It also worked after player 1's turn had ended. Player 1's turn stayed over.

  `DoEndTurn` in `Base/Assets/UI/ActionPanel.lua` sends the same request when you press **Next Turn** with your turn over. Confirmed in files.
- **Nothing is lost.** Player 0 moved units, bought one, and set production after a cancel, then ended its turn again. On the next turn, its units, production, and gold matched its orders.

### Orders after the end

- **An agent's order makes your turn active again.** It happened within about 0.2 s of each accepted order: production, a unit purchase, a tile purchase, research, a civic, a unit's move, and a unit's skip. The order itself went through.

  A refused order, which sends the game no request, changed nothing.
- **The turn that opens again is the local player's.** Production set for player 1 after its own turn had ended made player 0's turn active, and left player 1's over.
- **The round then waits for you.** With player 0's turn active again and both agents' turns over, turn 98 didn't end for 60 s. It ended after player 0's next end turn.
- **Ending your turn again at once works.** A handler sent `ACTION_ENDTURN` for player 0 on each `PlayerTurnActivated` with `isFirstTime` false. After each of three production orders for player 1, player 0's turn was over again within 2 s, and the round ended normally.
- **An agent's turn opens again while it is the local player.** An order from player 2, sent as player 1's turn ended at its switch, made player 1's turn active 0.2 s later. By then the mod had switched to player 2, and it switched back to player 1.

  An `ACTION_UNREADYTURN` sent right after player 1's end turn opened it with player 1 still in the seat. The [agent players mod](../../design/agents/turn-loop/turn-ends.md#a-turn-that-begins-again) ended the turn again each time.

  It did the same for player 0's turn, opened by an order at the first switch. All 9 of these rounds ended with every seat human. Confirmed, 2026-12-29, on turns 2 to 12 of a new hosted game with simultaneous turns.
- **Your own orders are mostly refused.** With player 0's turn over, moves and purchases failed. Research returned `ok` and wasn't set. Production was set, and made the turn active again.

### Your cancel and an agent's order

Confirmed on Windows, 2026-12-29, on turn 1 of new hosted games with simultaneous turns, one with the standard rules and one with Gathering Storm:

- **The events can't tell them apart.** A cancel and an agent's order each fired `LocalPlayerTurnUnready`, then `PlayerTurnActivated` with `isFirstTime` false.
- **Only your cancel comes from the turn panel.** `DoEndTurn` in `ActionPanel.lua` is the only code in the game's UI files that sends `ACTION_UNREADYTURN`. Confirmed in files.
- **A script that replaces the panel's sees the request.** It includes the script it replaces and wraps `UI`. It also ran in place of Expansion 2's replacement, and the panel drew and worked as before.
- **Each cancel logged one request.** A click on the turn button and the Enter key did, about 0.1 s before the turn began again. None of the agents' orders logged one.
- **A cancel right before an order counts.** The request was logged, and the turn began again once.
- **A click right after an order isn't a cancel.** Your turn is active again from `LocalPlayerTurnUnready`, about 0.07 s before `PlayerTurnActivated`, so the panel sends no `ACTION_UNREADYTURN`.

### Your turn ended again by the mod

Confirmed on Windows, 2026-12-29, in new hosted games with simultaneous turns, with [the rule](../../design/agents/turn-loop/turn-ends.md#your-turn) in the installed mod:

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

### The agents end first

- **The agents can end their turns while you still play.** The [one-call switch](human-seats.md#method) went to each agent, ended its turn, and went back to player 0, whose turn stayed active. No native AI played player 0. It could still move a unit, and its end turn started the next turn.
- **The switches clear your envoy blocker.** After both agents ended, player 0's cities, units, tiles, and research read the same, but `ENDTURN_BLOCKING_GIVE_INFLUENCE_TOKEN` was gone. The same happens to an agent, as [agent-reads.md](agent-reads.md#reads) says.
- **The switches still pause the game.** Each agent took about 13 s from the switch to player 0's return, as [late-turn-ends.md](late-turn-ends.md#what-we-know-now) shows for a late game.

### The core mod's end turn

- **One player's end turn blocks the others'.** After `SentientSystems_EndTurn(0, true)`, the call for player 1 failed with `You already ended turn 97. Wait for your next turn.` It failed with player 1 as the local player too.

  The core mod kept one turn for every player then, and now [keeps one for each](../../design/core/mod/actions/turn.md#end-the-turn).
- **A cancel clears it.** After player 0's cancel, `SentientSystems_EndTurn(0, true)` ended the turn again.

## Method

1. Load a late save with agents in human seats, as [human-seat-saves.md](human-seat-saves.md#method) says.
2. In `SentientSystemsCore_UI`, log `PlayerTurnActivated`, `PlayerTurnDeactivated`, `LocalPlayerTurnUnready`, and `UnitMoveComplete`.
3. End player 0's turn with `UI.RequestAction(ActionTypes.ACTION_ENDTURN, { REASON = "UserForced" })`. Read the turn number, and each seat's `IsHuman()` and `IsTurnActive()`.
4. Give player 0 a move, a purchase, research, and production. Watch the log for a turn that opens again.
5. Send `ACTION_UNREADYTURN`, give the same orders, and end the turn again.
6. For an agent's orders, end player 0's turn before each one, and read `Players[0]:IsTurnActive()` for 1.8 s after it.
7. End each agent's turn with the one-call switch in [human-seats.md](human-seats.md#method). If a turn begins again after it ended, end it again.
8. On the next turn, compare player 0's units, production, and gold with those before its last end turn.
9. For the agents first, do step 7 with player 0's turn active. Compare the sections of `SentientSystems_GetState(0)` before and after.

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

2. In the same script, log the events of step 2 above.
3. Host a game with two agents. End your turn with Shift and Enter, and cancel it with a click on the turn button, then with Enter.
4. End your turn again, and set an agent's research from `SentientSystemsCore_UI`. Then send the order and call `OnEndTurnClicked()` in `ActionPanel` right after each other, in both orders.

## Results

A game with 12 civs, from turn 96 to turn 101:

| Turn | Order of the ends | Result |
| --- | --- | --- |
| 96 | Player 0, a cancel, player 0, player 1, a cancel, player 0, player 2 | Turn 97 began. Player 2's turn began again once and needed a second end |
| 97 | Player 0, a reopened turn, player 0, player 1, player 2 | Turn 98 began |
| 98 | Player 0, player 1, a turn reopened by player 1's production, player 2 | The round waited until player 0 ended again |
| 99 | Player 0, ended again after each of player 1's orders, player 1, player 2 | Turn 100 began |
| 100 | Player 1, player 2, player 0 | Turn 101 began |

Player 0's orders with its turn over, and after a cancel:

| Order | Turn over | After a cancel |
| --- | --- | --- |
| Move a unit | Failed: `The game won't start that move.` | Moved |
| Buy a unit | Failed: `This city can't buy UNIT_IRONCLAD with gold now.` | Bought |
| Research | `ok`, but not set | Set |
| Production | Set, and the turn was active again | Set |

What logged a cancel, with player 0's turn over:

| What happened | Requests logged | Turn active again |
| --- | --- | --- |
| A click on the turn button | One | Yes |
| The Enter key | One | Yes |
| Player 1's research | None | Yes |
| A cancel, then player 1's research | One | Yes, once |
| Player 1's research, then a click | None | Yes, once |

Date checked: running game on Windows on 2026-12-22, and the cancels on 2026-12-29.
