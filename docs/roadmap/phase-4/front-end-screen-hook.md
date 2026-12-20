# Front-end screen hook

Test whether a mod's own front-end screen or main menu button can load by replacing one of the game's front-end screens. Part of [phase 4](README.md).

A front-end `AddUserInterfaces` action made no Lua state. See [lua/front-end.md](../../findings/lua/front-end.md#mod-lua-in-the-front-end). This step tries the other way in.

## Tasks

1. **Replaced screen.** In a test copy of the core mod, replace one front-end screen's Lua file, such as `MainMenu.lua`, with an `ImportFiles` front-end action. Add one print. Restart the game, and check `Lua.log`, `Modding.log`, and the state list. Commit: `docs: test a replaced front-end screen`.
2. **Own button.** If the replaced screen loads, add a main menu button that opens a test screen of the mod's own. Check that it opens, and that the game's own buttons still work. Commit: `docs: test a main menu button from a mod`.

## Done when

[lua/front-end.md](../../findings/lua/front-end.md) says whether a mod can run Lua in the front end, and by which way.

## Record

- [findings/lua/front-end.md](../../findings/lua/front-end.md#mod-lua-in-the-front-end): the results. The file nears the length limit, so split it by topic first if the results don't fit.
