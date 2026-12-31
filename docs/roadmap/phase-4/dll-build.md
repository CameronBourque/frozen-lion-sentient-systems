# DLL build

Build our DLL in the repo and in CI. The game doesn't load it until the [DLL load](dll-load.md). Part of [phase 4](README.md).

The design is in [dll.md](../../design/agents/dll.md#code). The code of the tests is in `tmp/dll-loader/`, which git ignores, so bring over what this step needs. MinHook comes with the first hook, in the [diplomacy DLL](dll-diplomacy.md).

## Tasks

1. **Build.** Add `packages/agents/dll/` with a CMake build of a DLL that passes every export to the game's own. Commit the list of exports, and generate the rest from it. Commit: `feat(agents): build a DLL that passes every call on`.

   Test it with a small DLL that stands in for the game's. Add a page with the C++ rules beside [rust.md](../../rules/code/rust.md), and the C++ files to the comment lint.
2. **macOS and Linux.** Build the same DLL there with MinGW-w64. Commit: `feat(agents): build the DLL on macOS and Linux`.
3. **CI.** Add a job that builds the DLL on Windows, macOS, and Linux, and runs its tests on Windows with both compilers. Commit: `ci: build the DLL on each system`.

## Done when

CI builds the DLL on each system, and passes its tests on Windows.

## Record

- [design/agents/dll.md](../../design/agents/dll.md#code): the build.
- [packages/agents/README.md](../../../packages/agents/README.md): how to build the DLL.
