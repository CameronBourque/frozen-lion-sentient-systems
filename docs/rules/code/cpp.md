# C++

The C++ setup of the mod's DLL, in `packages/agents/dll/`. Why the DLL is C++ is in [design/agents/dll.md](../../design/agents/dll.md#decisions). Part of the [code rules](README.md).

- **Build with `npm run build:dll`.** It configures CMake, builds the DLL into the mod's folder, and runs the tests. It needs Visual Studio with **Desktop development with C++**, and it finds the CMake that Visual Studio holds. Close the game first, because the game [locks the DLL](../../findings/dll/loading.md#when-the-dll-cant-work).
- **C++20 and MSVC, with `/W4 /WX`.** Every warning fails, in the tests too. `CMakeLists.txt` sets the flags.
- **Link the C++ runtime into the DLL.** `CMakeLists.txt` sets the static runtime, so a user [installs only the mod](../../design/agents/dll.md#code). Don't add a library that ships as a DLL of its own.

  Don't call `DisableThreadLibraryCalls`. The static runtime needs the thread notices that it turns off.
- **Do little in `DllMain`.** Windows holds a lock while it runs. Load the game's DLL on the first call to an export, not there.
- **Errors.** When something fails that the game can play on without, write a line with `Log` and go on. When the DLL can't work at all, return `FALSE` from `DllMain`, so that the game shows its own message and goes back to the main menu.
- **No bytes of the game's code in the repo.** `exports.txt` holds only names and ordinals. To make it again after a game update, run `dumpbin /exports` on the game's DLL.
- **Assembly only where C++ can't do the job.** `src/stubs.asm` repeats one macro for each export, so a new export needs no new code.
- **Names.** Files are in kebab case, functions and types in Pascal case, and variables in camel case. A global starts with `g_`, and a constant is in capitals.
- **Comments.** The [comment rules](comments.md) apply. [Lint](lint.md) checks them in C++ and in `CMakeLists.txt`. Nothing checks the `;` comments of assembly, so review does.
- **Tests.** [testing.md](../testing.md) says where the tests go and what stands in for the game.
