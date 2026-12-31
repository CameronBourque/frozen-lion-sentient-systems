# DLL load

Get the game to load our DLL. It hooks nothing yet. Part of [phase 4](README.md).

`npm run build:dll` builds the DLL into the mod's folder, as [dll.md](../../design/agents/dll.md#code) says. The code of the tests is in `tmp/dll-loader/`, which git ignores, so bring over what this step needs.

SQL that names a missing DLL stops each game that uses the mod. That is tested, on 2026-12-31. See [loading.md](../../findings/dll/loading.md#when-the-dll-cant-work).

## Tasks

1. **Load.** Add the SQL that saves the old `GameCores` row and names our DLL. A build on Windows copies it to the mod's folder once the DLL passes its tests. Commit: `feat(agents): load the mod's DLL with the game`.
2. **Starts from the menus.** Start a game from the setup screen, load a save from the load screen, and do both with DirectX 12. Use the DLL of the tests, which already reads the old row. Commit: `docs: test the ways a game loads our DLL`.
3. **Another mod's DLL.** Load the DLL of the old row first. See [chaining.md](../../findings/dll/chaining.md#method). Check it beside DeDesync, with DirectX 11 and 12. Commit: `feat(agents): load another mod's DLL before ours`.

## Done when

A new game and a load run on our DLL, alone and beside DeDesync, with DirectX 11 and 12. A checkout that wasn't built plays on the game's own DLL.

## Record

- [findings/dll/chaining.md](../../findings/dll/chaining.md#results) and [loading.md](../../findings/dll/loading.md#results): the results.
- [design/agents/dll.md](../../design/agents/dll.md#code): how the game loads the DLL.
