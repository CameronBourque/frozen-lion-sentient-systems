# Other DLL mods

Status: unconfirmed for the mods, except DeDesync and Civ6 Performance (Full), which ran beside our DLL in a running game on Windows. The others were read from their source or files. Confirmed for hooks on the same functions, which a test DLL of ours added.

Which Civ VI mods load a DLL of their own, how each one takes the gameplay DLL's place, and what that does to ours. How the game picks the DLL is in [loading.md](loading.md#how-the-game-picks-the-dll).

## Questions

The [DLL compatibility test](../../roadmap/phase-4/dll-compatibility-test.md) answers these.

1. Can our hook on the game mode tell its callers apart when another mod's hook runs before it? See [the order of the hooks](#hooks-on-the-same-functions).

## What we know now

A mod with no DLL doesn't touch the `GameCores` row, so it can't take our DLL's place.

### Mods that change the row

Only one mod's DLL can be in the row, so two of these mods exclude each other, unless one [loads the other's DLL](chaining.md).

- **[Community Extension](https://github.com/Wild-W/CivilizationVI_CommunityExtension/tree/2986a746b396eb93aad14f9afffb043a09c2c489) always changes the row.** That is commit `2986a74`. Its SQL has a `LoadOrder` of 10 and doesn't check `DllPrefix` first.
- **It adds Lua functions for modders.** Its DLL loads the real one and hooks it. None of the function offsets that our hooks use is in its source.
- **Community Extension is older than the game's current build.** Its last commit is from 2026-11-04, and the game's files are from 2026-11-20. It is reported broken since that update. Its author [says](https://forums.civfanatics.com/threads/community-extension-main-thread.690878/) that an update to the gameplay DLL breaks it.
- **Civ6AssetsLimitFix changes the row only when it's the game's own.** See [loading.md](loading.md#when-the-dll-cant-work).
- **DeDesync changes the row only when it's the game's own.** Its `LoadOrder` is 100, so it runs before ours. Its `.modinfo` blocks Community Extension. Steam Workshop item 3847143504, version 794, from mod files.
- **Civ6 Performance (Full) always changes the row.** Its `LoadOrder` is 100. The DLL it names installs Civ6DllLoader, which the mod includes with a gameplay plugin. Steam Workshop item 3856548507, version 300, from mod files.
- **c6se mods share one DLL.** It loads the plugins in each mod's `Binaries/Win64/c6se/` folder. From the [readme](https://github.com/bingyang1132/civ6-c6se-plugin-bridge/tree/bff194280cffadfb7895727486b15ea48dd4db4a) of a mod that bridges them, commit `bff1942`.

### Civ6DllLoader

From [its source](https://github.com/sociometry/Civ6DllLoader/tree/f93ce3431e45ff1ebf46c48b0b9d08500c642c41), version 1.5.5, commit `f93ce34`. Our hooks run under it as [a plugin](loader-plugin.md).

- **It installs itself in the game's folder.** It is a `winmm.dll` beside the game's `.exe`, which the game loads at startup.
- **It ignores the row when a gameplay plugin is on.** It then loads the game's own DLL, and any DLL that the row names isn't loaded.
- **With no such plugin, it leaves the row alone.** The file in the game's folder alone doesn't shut our DLL out.
- **It loads plugins from the mods that are on.** They sit in `Binaries/Win64/Plugins/GameCore/`, and each needs a version resource.
- **Only one plugin can hook a function.** The loader [refuses the second](loader-plugin.md#two-plugins-on-one-function).
- **It has no license.** Its author let another mod ship the loader, as that mod's [readme](https://github.com/bingyang1132/civ6-block-ai-diplomacy/tree/dca76fa10a0fe2d36b1d59eb6f78e890250a319a) says.

### GCML, the GameCore mod loader

From [its readme](https://github.com/steinekey/GameCoreModLoader/tree/be8fe9736eeac8379f2fdbf12393d7c708767227), commit `be8fe97`. It is under the MIT license.

- **It loads the DLL that was in the row before it.** Its SQL saves the old row in a table, then changes the row. Its DLL reads that table and loads the old DLL next.
- **The database is locked while the game loads the DLL.** A new connection gets "database schema is locked". Its DLL borrows the game's own connection, which it finds by offsets in the `.exe`.
- **One mod was found that uses it,** by the same author.

### A mod that blocks AI diplomacy

[civ6-block-ai-diplomacy](https://github.com/bingyang1132/civ6-block-ai-diplomacy/tree/dca76fa10a0fe2d36b1d59eb6f78e890250a319a), commit `dca76fa`, is a plugin of Civ6DllLoader.

- **It hooks the function at `0x187660`, as ours does.** It deletes an AI's request to any human player, so an agent in a human seat never gets it. The loader refuses the second hook on that function, so this plugin and ours can't both work.
- **By default, it blocks deals, alliances, warnings, and praise.** Peace, embassies, friendship, wars, and first meetings go through.

### Hooks on the same functions

Confirmed on Windows, 2026-12-23. A second DLL hooked two of the functions that ours hooks, at `0x187660` and `0x1657e0`. Both DLLs use MinHook.

- **Our DLL checks the game's build from the file on disk.** Another mod's hook changes a function's first bytes in memory, but not in the file. Our DLL logged both changed functions and hooked them too.
- **Both DLLs' hooks run when ours go in last.** Over three rounds, each logged the same 14 requests as the game, in the same order. The round went on past an AI's deal to an agent.
- **They unload and load again.** After an exit to the main menu, both DLLs unloaded, and both hooked the next game.
- **One wrong byte in the file still hooks nothing.** The second DLL's hooks stayed, and the game played to turn 4.
- **A hook that goes in after ours can stop the round.** Our hook on the game mode at `0x1657e0` knows its callers by their return address. When the other hook calls ours, the return address is in the other DLL.

  Our DLL then sent no notification for player 3's deal to player 2. The session stayed open, and the round stopped. No log line said why.
- **It doesn't always stop the round.** When the other hook ended with a jump to ours, the return address stayed the game's, and the round went on.

## Method

1. Search GitHub's code and repositories for `DllPrefix`, `GameCore_XP2`, and the names of the loaders.
2. In each mod's `.modinfo` and SQL, read the `LoadOrder` and the condition of the `UPDATE` on `GameCores`.
3. In Community Extension, search for the offsets in [ai-requests/](ai-requests/README.md) and [human-deals.md](human-deals.md).
4. In Civ6DllLoader, read `LoadDllDetour` in `DllLoaderRuntime/LoaderHooks.cpp`.
5. In Civ6DllLoader, read `InstallHookImpl` in `DllLoaderRuntime/HookEngine.cpp`. In civ6-block-ai-diplomacy, read `Detour_RequestSession` in `src/AIDiploBlock.cpp`.
6. In the Steam Workshop folder, `289070`, list the mods that hold a DLL. Read their `.modinfo` and SQL.
7. Build a second DLL that hooks `0x187660` and `0x1657e0` with MinHook, and logs each request. Make the hook at `0x1657e0` do work after its call, or the compiler turns the call into a jump.
8. Have our DLL load the second one before it adds its own hooks. Read the real DLL's file, and compare each function's bytes there. Log each function whose bytes in memory differ.
9. Load the turn 96 save with players 0 to 2 as human players, as [hook.md](ai-requests/hook.md#method) says. Play three rounds, and compare both logs with the "Requesting Session (B)" rows of `DiplomacyManager.csv`.
10. Exit to the main menu, start a new game, and read the log.
11. Load the second DLL after our hooks instead, and play one round of the turn 96 save. Then change one byte that our DLL expects, and play a new game to turn 4.

## Results

| Mod | How it gets in | Our DLL beside it |
| --- | --- | --- |
| Community Extension | The row | Not tested, because it is broken on this build |
| Civ6AssetsLimitFix | The row | Not tested |
| DeDesync | The row | Works. See [chaining.md](chaining.md#beside-dedesync) |
| Civ6 Performance (Full) | The row, then `winmm.dll` in the game's folder | Works. See [loader-plugin.md](loader-plugin.md#beside-civ6-performance-full) |
| c6se mods | The row | Not tested |
| Civ6DllLoader, with a gameplay plugin | `winmm.dll` in the game's folder | Works as a plugin |
| Civ6DllLoader, with its gameplay plugins off | The same | Works through the row |
| civ6-block-ai-diplomacy | A plugin of Civ6DllLoader | Not tested. Only one of the two can hook `0x187660` |

The rounds of the turn 96 save with the second DLL:

| Second DLL's hooks | Its hook at `0x1657e0` | Rounds | Result |
| --- | --- | --- | --- |
| Before ours | Ends with a jump | 3 | The rounds went on |
| Before ours | Works after its call | 1 | The round went on |
| After ours | Ends with a jump | 1 | The round went on |
| After ours | Works after its call | 1 | The round stopped at player 3's deal to player 2 |

No crash dump was written.

Date checked: the mods' source and files, and running game on Windows, on 2026-12-23.
