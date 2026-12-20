# Agent option test

Test whether a mod can add an **Agent** choice to each player slot on the setup screen, and whether the mark saves with the game. Part of [phase 4](README.md).

The [slot type design](../../design/agents/slot-type.md) puts **Agent** in each slot's player-type dropdown, as a label over one of the engine's slot types.

## Tasks

1. **Player parameter.** In a test copy of the core mod, add a player parameter with an `UpdateDatabase` front-end action. Check that the setup screen shows it for each slot, on both human and computer slots. Commit: `docs: test a per-slot option on the setup screen`.
2. **Player-type dropdown.** Check whether data alone can add a choice to the player-type dropdown, or whether the dropdown needs a change to the game's setup screen Lua. Commit: `docs: test an Agent choice in the player-type dropdown`.
3. **Saved mark.** Start a game with the option set on one computer slot. Check that `PlayerConfigurations[id]` reads it in `SentientSystemsCore_UI`, and that it survives a save and reload. Commit: `docs: test that the Agent mark saves with the game`.

## Done when

`docs/findings/lua/setup-screen.md*` says how a slot can be marked as **Agent** on the setup screen, and how in-game Lua reads the mark.

## Record

- `docs/findings/lua/setup-screen.md*`: the methods and results.
- [design/agents/slot-type.md](../../design/agents/slot-type.md): note which ways work.
