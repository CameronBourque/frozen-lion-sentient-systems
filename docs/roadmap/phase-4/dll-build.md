# DLL build

Build our DLL in the repo, and get the game to load it. It hooks nothing yet. Part of [phase 4](README.md).

The design is in [dll.md](../../design/agents/dll.md#code). The code of the tests is in `tmp/dll-loader/`, which git ignores, so bring over what this step needs. MinHook comes with the first hook, in the [diplomacy DLL](dll-diplomacy.md).

The missing DLL is tested, on 2026-12-31. See [loading.md](../../findings/dll/loading.md#when-the-dll-cant-work).

## Tasks

1. **Build.** Add `packages/agents/dll/` with a CMake build of a DLL that passes every export to the game's own. Commit the list of exports, and generate the assembly from it with a Node script. Commit: `feat(agents): build a DLL that passes every call on`.

   Test it with a small DLL that stands in for the game's. Add a page with the C++ rules beside [rust.md](../../rules/code/rust.md), and the C++ files to `scripts/slash-comments/`.
2. **CI.** Add a job on Windows that builds the DLL and runs its tests. Commit: `ci: build the DLL on Windows`.
3. **Load.** Add the SQL that saves the old `GameCores` row and names our DLL. The build copies it to the mod's folder after the DLL. Commit: `feat(agents): load the mod's DLL with the game`.
4. **Another mod's DLL.** Load the DLL of the old row first. See [chaining.md](../../findings/dll/chaining.md#method). Commit: `feat(agents): load another mod's DLL before ours`.
5. **Starts not tested yet.** Start a game from the setup screen, load a save from the load screen, and do both with DirectX 12. Commit: `docs: test the ways a game loads our DLL`.

## Done when

CI builds the DLL and passes its tests. A new game and a load run on our DLL, alone and beside DeDesync, with DirectX 11 and 12. A checkout that wasn't built plays on the game's own DLL.

## Record

- [findings/dll/chaining.md](../../findings/dll/chaining.md#questions) and [loading.md](../../findings/dll/loading.md#questions): the answers.
- [design/agents/dll.md](../../design/agents/dll.md#code): the build.
- [packages/agents/README.md](../../../packages/agents/README.md): how to build the DLL.
