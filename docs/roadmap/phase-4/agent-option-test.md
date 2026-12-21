# Agent option test

Test how the mod can mark a player as an agent, whether the setup screen can offer an **Agent** choice in each slot, and whether the mark saves with the game. Part of [phase 4](README.md).

The mark answers question 4 of the [computer slot test](../../design/agents/slot-type.md#computer-slot-test). The [slot type design](../../design/agents/slot-type.md) puts **Agent** in each slot's player-type dropdown, as a label over one of the engine's slot types.

## Tasks

1. **Marks.** From the tuner, mark one computer player with a player property and a player configuration value. For each one, check that `SentientSystemsCore_UI` reads it for that player, and that it survives a save and reload.

   Commit: `docs: test ways to mark a player as an agent`.
2. **Player parameter.** In a test copy of the core mod, add a player parameter with an `UpdateDatabase` front-end action. Check that the setup screen shows it for each slot, on both human and computer slots.

   In the same copy, add a modifier with a gameplay `UpdateDatabase` action, so its restart serves both. Attach it to one computer player with `AttachModifierByID`, and check that `SentientSystemsCore_UI` reads it for that player, and that it survives a save and reload.

   Commit: `docs: test a per-slot option on the setup screen`.
3. **Player-type dropdown.** Check whether data alone can add a choice to the player-type dropdown, or whether the dropdown needs a change to the game's setup screen Lua. Commit: `docs: test an Agent choice in the player-type dropdown`.
4. **Saved mark.** Start a game with the option set on one computer slot. Check that `PlayerConfigurations[id]` reads it in `SentientSystemsCore_UI`, and that it survives a save and reload. Commit: `docs: test that the Agent mark saves with the game`.

## Done when

[findings/lua/setup-screen/player-marks.md](../../findings/lua/setup-screen/player-marks.md) says which marks in-game Lua can read for a player after a reload, and [slot-options.md](../../findings/lua/setup-screen/slot-options.md) says how a slot can be marked as **Agent** on the setup screen.

## Record

- [findings/lua/setup-screen/player-marks.md](../../findings/lua/setup-screen/player-marks.md): the marks written from the tuner, the modifier, and the saved mark.
- [findings/lua/setup-screen/slot-options.md](../../findings/lua/setup-screen/slot-options.md): the player parameter and the player-type dropdown.
- [design/agents/slot-type.md](../../design/agents/slot-type.md#computer-slot-test): answer question 4, and note which ways work.
