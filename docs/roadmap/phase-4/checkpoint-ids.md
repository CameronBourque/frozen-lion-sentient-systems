# Checkpoint IDs

Keep a checkpoint ID in the game, so that every save names the agents' memory that belongs to it. Part of [phase 4](README.md).

When the bridge makes a new ID is in [memory.md](../../design/memory.md#checkpoint-ids).

## Tasks

1. **Property.** In `GameCore_Tuner`, write a test key with `Game:SetProperty`. Save, exit to the main menu, load the save, and read the key there and in `SentientSystemsCore_UI`.

   If it doesn't survive, use a property of player 0, because [a player's property does](../../findings/lua/setup-screen/player-marks.md#what-we-know-now). Commit: `docs: test a game property across a reload`.
2. **Core mod.** Add a function to the [gameplay script](../../design/core/mod/README.md#gameplay-script) that writes the ID, one that the bridge calls through the UI script, and the ID to `SentientSystems_GetGame()`. Commit: `feat(core): keep a checkpoint ID in the game`.
3. **Bridge.** Make a new ID at the three times that the design names, and log it with the ID before it. Commit: `feat(core): write a checkpoint ID before each end turn`.

## Done when

The bridge logs a new ID for each agent's turn, a held end turn included. A save made during your turn reads back the last of them after a load.

## Record

- [findings/game-api.md](../../findings/game-api.md#questions): answer question 1.
- [risks/connection.md](../../risks/connection.md): settle the game property risk.
- [design/core/mod/game.md](../../design/core/mod/game.md): the ID in the game facts, and the function that writes it.
- [design/core/bridge/logs.md](../../design/core/bridge/logs.md): the log event.
