# C++

The C++ setup of the mod's DLL, in `packages/agents/dll/`. Why the DLL is C++ is in [design/agents/dll/build.md](../../design/agents/dll/build.md#decisions). Part of the [code rules](README.md).

- **Build with `npm run build:dll`.** It configures CMake and builds the DLL into the mod's folder. On Windows it also runs the tests, which are Windows programs, and then adds [the SQL that names the DLL](../../design/agents/dll/build.md). Close the game first, because the game [locks the DLL](../../findings/dll/loading.md#when-the-dll-cant-work).
- **Every system builds the same Windows DLL.** `CMakeLists.txt` picks the compiler by the system it runs on. Install what your system needs:

  | System | Compiler | Install |
  | --- | --- | --- |
  | Windows | MSVC | Visual Studio with **Desktop development with C++**. The build finds the CMake that Visual Studio holds |
  | macOS | MinGW-w64 | `brew install cmake mingw-w64` |
  | Linux | MinGW-w64 | CMake 3.28 or later and `x86_64-w64-mingw32-g++`. On Ubuntu, `apt install cmake g++-mingw-w64-x86-64` |

  `mingw.cmake` names the MinGW-w64 compiler. To use another one, run `npm run build:dll -- --toolchain <file>` with a toolchain file of your own. The script passes every option on to CMake. In PowerShell, write the first `--` as `'--'`.

  CMake keeps the compiler of the first build. To change it, delete `packages/agents/dll/build/`.
- **C++20, with every warning an error.** This holds for both compilers, and in the tests too, but not for MinHook's C. `CMakeLists.txt` sets the flags.
- **Only what both compilers have.** Don't use an MSVC extension, or `std::format`, which GCC lacks before version 13. Where the compilers differ, put both ways in one header, as `src/return-address.h` does.
- **A test starts with `int wmain(int, wchar_t** arguments)`.** The MinGW-w64 build doesn't link with `main`, and MSVC accepts both, so only the `DLL` workflow would show the mistake.
- **Link the C++ runtime into the DLL.** `CMakeLists.txt` sets the static runtime, so a user [installs only the mod](../../design/agents/dll/build.md). Don't add a library that ships as a DLL of its own.

  Don't call `DisableThreadLibraryCalls`. The static runtime needs the thread notices that it turns off.
- **Leave MinHook's source as it is.** `minhook/` holds the files that a 64-bit build needs from [MinHook 1.3.4](https://github.com/TsudaKageyu/minhook/tree/c3fcafdc10146beb5919319d0683e44e3c30d537), commit `c3fcafd`. They are byte for byte the same, and lint skips them.

  To update it, copy the same files from a [newer release](https://github.com/TsudaKageyu/minhook/releases), and change the version here. Then run `npm run build:dll`, and test the hooks in the game.
- **Do little in `DllMain`.** Windows holds a lock while it runs. Load the game's DLL on the first call to an export, not there.
- **Errors.** When something fails that the game can play on without, write a line with `Log` and go on. When the DLL can't work at all, return `FALSE` from `DllMain`, so that the game shows its own message and goes back to the main menu.
- **No bytes of the game's code in the repo.** `exports.txt` holds only names and ordinals. To make it again after a game update, run `dumpbin /exports` on the game's DLL.
- **Hook a function through `AddHooks`.** Add it to the DLL's list, with every function that the hook depends on. Take the size from the function's entry in the game DLL's `.pdata`. For the hash, build with a wrong one and read the right one in [the log](../../design/agents/dll/loading.md#log).
- **Assembly only where C++ can't do the job.** `src/stubs.asm` repeats one macro for each export, so a new export needs no new code. `src/stubs.S` is the same code for GCC and Clang, so change both.
- **Names.** Files are in kebab case, functions and types in Pascal case, and variables in camel case. A global starts with `g_`, and a constant is in capitals.
- **Comments.** The [comment rules](comments.md) apply. [Lint](lint.md) checks them in C++ and in `CMakeLists.txt`. It reads `stubs.S` too, but not the `;` comments of `stubs.asm`, so review checks those.
- **Tests.** [testing.md](../testing.md) says where the tests go and what stands in for the game.
