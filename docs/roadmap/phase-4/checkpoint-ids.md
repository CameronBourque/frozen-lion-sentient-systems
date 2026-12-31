# Checkpoint IDs

Keep a checkpoint ID in the game, so that every save names the agents' memory that belongs to it. Part of [phase 4](README.md).

When the bridge makes a new ID is in [memory.md](../../design/memory.md#checkpoint-ids).

## Tasks

1. **Property.** Test whether [saves keep a game property](../../findings/game-api.md#game-properties-for-checkpoint-ids). Commit: `docs: test a game property across a reload`.
2. **Core mod.** Add functions to the [gameplay script](../../design/core/mod/README.md#gameplay-script) that write and read the ID. Add `SentientSystems_SetCheckpoint`, which the bridge calls and which returns the ID before it, and the ID to `SentientSystems_GetGame()`.

   Commit: `feat(core): keep a checkpoint ID in the game`.
3. **End turns.** Mark the actions that end a turn, `end_turn` and `vote_in_congress`, in their specs. In `runAction`, make a new ID before each one, and log it with the ID before it. Commit: `feat(core): write a checkpoint ID before each end turn`.
4. **Answers and the first turn.** Make an ID after `respond_to_session` and `respond_to_deal`, and at the first agent turn of a game with none. Commit: `feat(core): write a checkpoint ID after answers and on the first turn`.

## Done when

The bridge logs a new ID for each agent's turn, a held end turn and a World Congress vote included. A save made during your turn reads back the last of them after a load.

## Record

- [design/core/mod/game.md](../../design/core/mod/game.md): the ID in the game facts, and the function that writes it.
- [design/core/bridge/logs.md](../../design/core/bridge/logs.md): the log event.
