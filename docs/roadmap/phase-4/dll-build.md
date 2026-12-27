# DLL build

Build our DLL in the repo, and get the game to load it. It hooks nothing yet. Part of [phase 4](README.md).

The design is in [dll.md](../../design/agents/dll.md). The code of the tests is in `tmp/dll-loader/`, which git ignores, so bring over what this step needs.

## Tasks

1. **Build.** Add `packages/agents/dll/` with a DLL that passes every export to the game's own, its build script, and MinHook at a pinned version. Add a CI job on Windows, and a page with the C++ rules beside [rust.md](../../rules/code/rust.md). Commit: `feat(agents): build a DLL that passes every call on`.
2. **Load.** Add the SQL that saves the old `GameCores` row and names our DLL, and load the DLL of the old row first. See [chaining.md](../../findings/dll/chaining.md#method). Commit: `feat(agents): load the mod's DLL with the game`.
3. **Starts not tested yet.** Start a game from the setup screen, load a save from the load screen, and do both with DirectX 12. Start one with the DLL missing from the mod's folder, as in a checkout that wasn't built. Commit: `docs: test the ways a game loads our DLL`.

## Done when

CI builds both DLLs. A new game and a load run on our DLL, alone and beside DeDesync, with DirectX 11 and 12.

## Record

- [findings/dll/chaining.md](../../findings/dll/chaining.md#questions) and [loading.md](../../findings/dll/loading.md#questions): the answers, and the missing DLL.
- [design/agents/dll.md](../../design/agents/dll.md#code): the build.
- [packages/agents/README.md](../../../packages/agents/README.md): how to build the DLL.
