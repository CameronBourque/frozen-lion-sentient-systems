# Congress vote ends the turn

`vote_in_congress` ends the game turn, but the agent loop counts only `end_turn` as the end of a turn, so the agent plays on and can lose its next turn.

This debt breaks play at every World Congress session. Fix it before the next full game.

## Now

- `SentientSystems_VoteInCongress` in `packages/core/mod/Scripts/Actions/SentientSystemsCore_ActionsWorldCongress.lua` sends the votes, then `WORLD_CONGRESS_SUBMIT_TURN` and `UI.RequestAction(ActionTypes.ACTION_ENDTURN)`, as [world-congress.md](../design/core/mod/actions/world-congress.md) says.
- It doesn't set `requestedTurn` in `SentientSystemsCore_ActionsTurn.lua`, so a later `end_turn` in the same turn isn't refused.
- `afterCall` in `packages/core/bridge/src/agents/runners/shared.ts` returns `{ ended: true }` only for a successful call named `end_turn`. The `END_TURN` constant is repeated in `end-turn-only-runner.ts`.
- After a vote, the runner keeps calling the model. A reply with no tool call gets the nudge to call `end_turn`. That call either sends a second end turn request on the same turn, which `actions/turn.ts` says can skip a turn, or ends the next turn before the agent reads it.
- While the old turn runs, `turnSignal` in `agents/turn-signal.ts` skips the next turn's signal with `turn_skipped`, so that turn gets no turn message and no start metrics line.
- No test in `packages/core/bridge/test/agents/` covers a turn that a vote ends.
- Only `SentientSystemsCore_ActionsTurn.lua` and `SentientSystemsCore_ActionsWorldCongress.lua` call `ACTION_ENDTURN`, so the vote is the only other action that ends a turn.

## Proposal

Export one set of turn-ending tool names from `shared.ts`, `end_turn` and `vote_in_congress`, and have `afterCall` end the turn on a successful call to either. `end-turn-only-runner.ts` imports the set instead of its own constant.

Optionally, have `VoteInCongress` set `requestedTurn` too, so a stray `end_turn` after a vote is refused in the core mod as well.

## Questions

- Does the core mod also set `requestedTurn` after a vote, or is the bridge fix enough?
- Does a turn the vote ends need its own log text, such as "ended turn 85 with the congress vote"?

## Done when

A successful `vote_in_congress` ends the agent's turn in every runner, the loop logs `turn_ended` for it, and a loop test covers it.
