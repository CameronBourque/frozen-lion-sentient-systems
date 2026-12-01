# Congress vote ends the turn

`vote_in_congress` ends the game turn, and the agent loop now ends the agent's turn with it, but the core mod still takes a second vote or an `end_turn` in the same turn.

The vote ends the turn on purpose. A player who submits the votes again breaks the votes and the Diplomatic Favor they cost. Fix it before the next full game.

## Now

- `SentientSystems_VoteInCongress` in `packages/core/mod/Scripts/Actions/SentientSystemsCore_ActionsWorldCongress.lua` sends the votes, then `WORLD_CONGRESS_SUBMIT_TURN` and `UI.RequestAction(ActionTypes.ACTION_ENDTURN)`, as [world-congress.md](../design/core/mod/actions/world-congress.md) says.
- `afterCall` in `packages/core/bridge/src/agents/runners/shared.ts` ends the agent's turn after a `vote_in_congress` that goes through, as after an `end_turn`, so the agent loop makes no call after a vote.
- The vote doesn't set `requestedTurn` in `SentientSystemsCore_ActionsTurn.lua`, so a later `end_turn` in the same turn isn't refused. A second end turn request can skip a turn.
- `VoteInCongress` only checks that a session is up. If the session still shows between the submit and the turn change, a client that calls it again submits the votes a second time.
- Only `SentientSystemsCore_ActionsTurn.lua` and `SentientSystemsCore_ActionsWorldCongress.lua` call `ACTION_ENDTURN`, so the vote is the only other action that ends a turn.

## Proposal

Have `VoteInCongress` record the turn it ended, as `EndTurn` sets `requestedTurn`, through a shared global in `SentientSystemsCore_ActionsTurn.lua`. Then refuse an `end_turn` or a second vote in that turn, with a reason that says the vote already ended it.

## Questions

- Does the session still show after the submit, before the turn changes? A live check answers it, but the guard holds either way.

## Done when

A second vote or an `end_turn` after a vote in the same turn is refused in the core mod, and a Lua test covers each.
