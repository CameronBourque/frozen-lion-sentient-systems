# Our hooks as a Civ6DllLoader plugin

Status: confirmed. In a running game on Windows, our hooks worked as a plugin of Civ6DllLoader 1.5.5 beside another mod's plugin, and through the `GameCores` row when the loader's gameplay plugins were off.

What our hooks need to run under Civ6DllLoader, which takes the row's place when a gameplay plugin is on. How the loader works is in [other-mods.md](other-mods.md#civ6dllloader).

## Questions

1. Which of two mods' plugins loads first? A plugin that hooks one of our functions first [keeps ours out](#two-plugins-on-one-function).

## What we know now

Confirmed on Windows with Civ VI 1.0.12.74, DirectX 11, on 2026-12-23, except where a line says otherwise.

### The plugin

- **It exports three functions.** `Civ6PluginKind` returns 2 in its low half for a gameplay plugin, and 1 in its high half for the interface's version. `OnLoad` takes a context and returns 1, or 0 to refuse. `OnUnload` takes nothing.
- **The context gives it functions by name.** It holds its size, the interface's version, and a function that takes a name. Our plugin asks for `InstallHook` only.
- **It needs a file version above zero.** The loader reads it from the version resource with ID 1. From mod files.
- **The hooks are the same code.** Only the call that adds a hook differs. The plugin has no exports to pass on, because the loader loads the game's own DLL.
- **Our hook on the game mode knows its callers.** The loader's code jumps to our hook, so the return address stays the game's.

### Both ways in one mod

- **The core mod can hold both DLLs.** With the loader's gameplay plugins on, the plugin loaded and the row's DLL didn't. With them off, the row's DLL loaded and the plugin didn't. Each time, the five functions were hooked once.
- **The loader can switch over between two games.** `ENABLE_GAMECORE` in its `config.ini` was changed at the main menu, and the next load followed it.

### Two plugins on one function

- **The loader refuses the second hook.** A copy of our plugin under another name asked for the same functions, and `InstallHook` returned false.
- **A plugin that returns 0 loses all its hooks.** The copy did, and the loader shut it out. The first plugin's hooks stayed, and the game played to turn 3.

### Beside Civ6 Performance (Full)

- **Its installer ran from our DLL.** With no loader in the game's folder, our DLL took the row and [loaded the installer](chaining.md) that was there before. It added `winmm.dll`, showed a message, and restarted the game.
- **The rounds went on.** Over three rounds, our plugin logged the same 14 requests as the game, in the same order. Each AI request to an agent became a notification.
- **Its own gameplay plugin worked too.** Its log had a line for each turn, with the work that it skipped.
- **The installer does nothing when the loader is there.** With the gameplay plugins off, our DLL loaded it again, and it logged that the loader is installed. No message came.

## Method

The source is in `tmp/dll-loader/`, which isn't committed.

1. Build the hooks of [chaining.md](chaining.md#method) a second time as a plugin, with a version resource. Write the declarations of the context and the exports ourselves.
2. Put it in the core mod's copy, in `Binaries/Win64/Plugins/GameCore/`, beside the row's DLL in `Binaries/Win64/`.
3. List the files in the game's folder. Turn Civ6 Performance (Full) on in the main menu, and start a game. Close the installer's message, and wait for the game to restart.
4. Play three rounds of the turn 96 save, as [hook.md](ai-requests/hook.md#method) says, and save. Compare our log with the "Requesting Session (B)" rows of `DiplomacyManager.csv`. Compare the real DLL's code in memory with its file.
5. At the main menu, add a copy of the plugin under another name. Start a new game, and read `Civ6DllLoader_Loader.log`.
6. At the main menu, set `ENABLE_GAMECORE=false` in `Civ6DllLoader/config.ini` in the game's folder. Load the save, play a round, and compare again.
7. Turn the mod off and close the game. Delete `winmm.dll` and the `Civ6DllLoader` folder beside the game's `.exe`, and compare the files with the list.

## Results

| Loader's gameplay plugins | Our DLL that loaded | Rounds | Requests logged by ours and by the game | Changed places in the code |
| --- | --- | --- | --- | --- |
| On | The plugin | 3 | 14 and 14 | 7, five of them ours |
| Off | The row's | 1 | 4 and 4 | 5, all ours |

Date checked: running game on Windows and the loader's source on 2026-12-23.
