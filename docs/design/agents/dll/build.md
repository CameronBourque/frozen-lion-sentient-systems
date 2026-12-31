# DLL build

What the source of our DLLs is written in, what the build writes, and which compilers build it. Part of [our DLLs](README.md).

## Source

The source is C++ in `packages/agents/dll/`. It uses [MinHook](https://github.com/TsudaKageyu/minhook) to add the hooks, and no code from another Civ VI mod.

**The mod is all that a user installs.** The build compiles MinHook and Microsoft's C++ runtime into each DLL, and the diplomacy DLL reads databases with the SQLite that Windows has.

MinHook's source is in the repo at [a pinned version](../../../rules/code/cpp.md), and the build copies its license next to the DLLs, as `MinHook-LICENSE.txt`.

Only the diplomacy DLL holds the code that passes the exports on and loads other DLLs. The code that checks the game's bytes, adds hooks, and writes the log is shared by both DLLs and their plugins, which add only their own hooks.

The repo holds the names and ordinals of the game DLL's exports in `exports.txt`, and CMake generates the rest from it. It holds no bytes of the game's code, only [the hashes](loading.md#hook-check).

## Output

The build writes the DLLs to `Binaries/Win64/` in the mod's folder, and git ignores them.

The SQL that names the diplomacy DLL is `SentientSystemsAgents_GameCore.sql`, beside the DLL's source. The build deletes the mod's copy in `Data/` first. It copies the SQL there again only on Windows, once the DLLs are built and their tests pass. Git ignores the copy.

So a checkout that wasn't built, or whose last build failed, has no SQL and [plays on the game's own DLL](../../../findings/dll/loading.md#when-the-dll-cant-work).

## Compilers

MSVC builds the DLLs on Windows, and MinGW-w64 builds the same ones on macOS and Linux. The DLLs that ship are the ones from MSVC.

CI builds the DLLs on each system with warnings as errors, and runs the tests that need no game on Windows, for both compilers. The game's own DLL can't be in CI, because the repo holds none of Firaxis's files. The tests use a small DLL with the same exports in its place.

## Decisions

| Decision | Reason |
| --- | --- |
| C++, not Rust | The hooks that the tests proved are C++, and so is MinHook. A rewrite would need every test again |
| MinHook, not another library or our own code | It is small, its license allows it, and [the tests in the game](../../../findings/dll/README.md) used it. Another library would need them again, and our own code would have to move the game's instructions safely |
| A build on macOS and Linux too, with MinGW-w64 | People can work on the DLL from any system. MinGW-w64 is in Homebrew and in the Linux package managers, while Microsoft's compiler runs only on Windows |
| MSVC for the DLL that ships | The tests in the game used it. One compiler for the releases means that a bug report is about the same code |
| The mod has the SQL only after a build that passed | SQL that names a missing DLL [stops every new Gathering Storm game](../../../findings/dll/loading.md#when-the-dll-cant-work), with a message that doesn't name the mod |
| Only a build on Windows writes the SQL | The macOS and Linux games can't load the DLL, and SQL that names it [may stop every game there](../../../tech-debt/macos-linux-releases.md#now) |
