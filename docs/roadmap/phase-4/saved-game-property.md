# Saved game property

Test whether a game property that a script writes survives a save and reload, so checkpoint IDs can live in the save. Part of [phase 4](README.md).

## Tasks

1. **Gameplay state.** From the tuner, call `Game:SetProperty` in a gameplay state with a test key. Save, quit to the main menu, and load the save. Read the key with `Game:GetProperty` in the same state and in `SentientSystemsCore_UI`. Commit: `docs: test a game property across a reload`.
2. **UI state.** Call `Game:SetProperty` from `SentientSystemsCore_UI`, and check whether it writes, fails, or is missing there. Then repeat the save and reload. Commit: `docs: test game properties from UI Lua`.

## Done when

[findings/game-api.md](../../findings/game-api.md#game-properties-for-checkpoint-ids) says which Lua states can write a game property, and whether it survives a reload.

## Record

- [findings/game-api.md](../../findings/game-api.md#questions): answer question 1, and add the method and results.
- [risks.md](../../risks.md): settle the game property risk, or add its fallback.
- [memory.md](../../design/memory.md#checkpoint-ids): name the Lua state that writes the ID.
