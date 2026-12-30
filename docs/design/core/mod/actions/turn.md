# End turn action

How the core mod ends the turn, as the **Next Turn** button does. Part of the [action API](README.md).

## End the turn

`SentientSystems_EndTurn(playerID, force)` in `Scripts/Actions/SentientSystemsCore_ActionsTurn.lua` sends `UI.RequestAction(ActionTypes.ACTION_ENDTURN)`. See [ending the turn](../../../../findings/actions/end-turn.md#ending-the-turn).

The request ends the turn even with a blocker left, so the action checks the blockers itself, as `DoEndTurn` in `ActionPanel.lua` does. Without `force`, it fails while a blocker is left or a unit needs orders. With `force`, it sends the request anyway.

A forced end's result lists what it skipped in `skipped`, in the shape of the state's `blockers` section, even when the lists are empty.

The blockers come from `SentientSystems_GetBlockerState`, the same list the state's `blockers` section has.

The action leaves out the three unit blockers, `ENDTURN_BLOCKING_UNITS`, `ENDTURN_BLOCKING_UNIT_NEEDS_ORDERS`, and `ENDTURN_BLOCKING_STACKED_UNITS`, and lists the units that need orders in their place. See [end-turn-blockers.md](../../../../findings/state/end-turn-blockers.md).

The action fails while any diplomacy session is open with the [player in the seat](README.md#answer-a-leader-screen-first), with or without `force`, and names the player. A deal points to the deal response, and any other session to the session response.

The reason comes from `SentientSystems_GetOpenSessionFailure`. It also counts a session that the player opened, which [the other actions](README.md#answer-a-leader-screen-first) leave out. See [with a leader screen up](../../../../findings/actions/end-turn-holds.md#with-a-leader-screen-up).

The action keeps the turn of each player's last request, and fails for a player's second call in that turn, with or without `force`. The turns are kept in the UI script's Lua state, so a reload clears them.

`SentientSystems_RequestEndTurn(playerID)` sends the request and keeps its turn for the player. The [vote action](world-congress.md#vote-in-a-session) ends the turn through it too, so an end turn after a vote fails the same way.

The turn signal's handler also clears the turn of the player whose turn starts, because the game can cancel the end of a turn and start the same turn again.

It does so for a person's turn too, because a run can stop before the game cancels the end of its turn. A run started again in that turn can then end it.

It keeps the turn of an agent that is [done](../../../architecture/held-requests.md#agents-that-are-done), whose turn the agent players mod ends again.

Its reasons, in order, name a turn already ended, an open session, then the blockers, each with the choice that resolves it, and the IDs of the units that need orders.

The end turn is a [held request](../../../architecture/held-requests.md) for an agent that isn't the local player. `SentientSystems_RequestEndTurn` holds it and returns true, so the end turn after a vote is held too.

A held end turn counts as the player's request for the turn, so a second call fails. After the switch it goes out with no checks.

On the bridge, the `endTurn` spec in `src/actions/turn.ts` declares the tool and its call, and the turn loop runs it for a forced end.

## Decisions

| Decision | Reason |
| --- | --- |
| The action checks the blockers, and `force` skips the check | The game's request skips them, so without the check an agent could end a turn with no research and no production. `force` keeps a way out when a blocker has no action yet |
| A forced end lists the blockers it skipped in its result | The list comes from the same read as the check, in one call, so the bridge can log what a forced end skipped without a second read that could go stale |
| Units that need orders block the turn, from the units list | The **Next Turn** button waits for them too. The game updates the unit blockers only on its own events, so they can be stale |
| An open session refuses the end turn, even with `force` | With a session open, the request only closes the leader screen, and the AI turns wait for the session. The action records the request, so a refusal keeps the next call from failing as a turn already ended |
| One request at most in a turn for each player, even with `force` | A player's second request while the first is in progress can skip a turn. One turn kept for every player would refuse the second agent's end turn |
| The turn signal clears the request | When the game cancels the end of a turn, it starts the turn again on the same turn number. The request no longer stands, so a new one can't skip a turn |
