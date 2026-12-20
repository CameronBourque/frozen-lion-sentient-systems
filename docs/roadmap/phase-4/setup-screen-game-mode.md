# Setup screen game mode

Test whether a mod can add a game mode of its own to the setup screen with data alone, and whether in-game Lua can read the choice. Part of [phase 4](README.md).

A mod's Lua doesn't load in the front end, but the game's own mods change it with data. See [lua/front-end.md](../../findings/lua/front-end.md#mod-lua-in-the-front-end).

## Tasks

1. **Finding.** Add `docs/findings/lua/setup-screen.md*` with this step's questions and a method. List it in the folder's index. Commit: `docs: add the setup screen finding`.
2. **Game mode entry.** In a test copy of the core mod, add a game mode or a game parameter with an `UpdateDatabase` front-end action. Check that the setup screen shows it. Check that `GameConfiguration.GetValue` reads it in game and after a reload.

   Commit: `docs: test a mod's game mode on the setup screen`.

## Done when

`docs/findings/lua/setup-screen.md*` says whether a mod's game mode shows on the setup screen, and how a game reads it.

## Record

- `docs/findings/lua/setup-screen.md*`: the method and results.
