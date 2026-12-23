# Other DLL mods

Status: unconfirmed. Read from the source of each mod on GitHub. None of them ran in the game beside our DLL.

Which Civ VI mods load a DLL of their own, how each one takes the gameplay DLL's place, and what that does to ours. How the game picks the DLL is in [loading.md](loading.md#how-the-game-picks-the-dll).

## Questions

The [DLL compatibility test](../../roadmap/phase-4/dll-compatibility-test.md) answers these.

1. Can our DLL find out which mod's DLL the row named before ours, and load that one next?
2. Does our DLL work as a plugin of Civ6DllLoader?
3. Do our hooks work when another mod's hooks are already in the real DLL?

## What we know now

A mod with no DLL doesn't touch the `GameCores` row, so it can't take our DLL's place.

### Mods that change the row

Only one mod's DLL can be in the row, so two of these mods exclude each other.

- **[Community Extension](https://github.com/Wild-W/CivilizationVI_CommunityExtension/tree/2986a746b396eb93aad14f9afffb043a09c2c489) always changes the row.** That is commit `2986a74`. Its SQL has a `LoadOrder` of 10 and doesn't check `DllPrefix` first. Ours runs later and changes only the game's own row, so theirs stays.
- **It adds Lua functions for modders.** Its DLL loads the real one and hooks it. None of the function offsets that our hooks use is in its source.
- **Civ6AssetsLimitFix changes the row only when it's the game's own.** See [loading.md](loading.md#when-the-dll-cant-work).
- **c6se mods share one DLL.** It loads the plugins in each mod's `Binaries/Win64/c6se/` folder. From the [readme](https://github.com/bingyang1132/civ6-c6se-plugin-bridge/tree/bff194280cffadfb7895727486b15ea48dd4db4a) of a mod that bridges them, commit `bff1942`.

### Civ6DllLoader

From [its source](https://github.com/sociometry/Civ6DllLoader/tree/f93ce3431e45ff1ebf46c48b0b9d08500c642c41), version 1.5.5, commit `f93ce34`.

- **It installs itself in the game's folder.** It is a `winmm.dll` beside the game's `.exe`, which the game loads at startup.
- **It ignores the row when a gameplay plugin is on.** It then loads the game's own DLL, and any DLL that the row names isn't loaded.
- **With no such plugin, it leaves the row alone.** The file in the game's folder alone doesn't shut our DLL out.
- **It loads plugins from the mods that are on.** They sit in `Binaries/Win64/Plugins/GameCore/`, and each needs a version resource.
- **Plugins can hook the same function.** The loader puts one hook on it and calls each plugin's.
- **It has no license.** Its author let another mod ship the loader, as that mod's [readme](https://github.com/bingyang1132/civ6-block-ai-diplomacy/tree/dca76fa10a0fe2d36b1d59eb6f78e890250a319a) says.

### GCML, the GameCore mod loader

From [its readme](https://github.com/steinekey/GameCoreModLoader/tree/be8fe9736eeac8379f2fdbf12393d7c708767227), commit `be8fe97`. It is under the MIT license.

- **It loads the DLL that was in the row before it.** Its SQL saves the old row in a table, then changes the row. Its DLL reads that table and loads the old DLL next.
- **The database is locked while the game loads the DLL.** A new connection gets "database schema is locked". Its DLL borrows the game's own connection, which it finds by offsets in the `.exe`.
- **One mod was found that uses it,** by the same author.

### A mod that blocks AI diplomacy

[civ6-block-ai-diplomacy](https://github.com/bingyang1132/civ6-block-ai-diplomacy/tree/dca76fa10a0fe2d36b1d59eb6f78e890250a319a), commit `dca76fa`, is a plugin of Civ6DllLoader.

- **It hooks the function at `0x187660`, as ours does.** It deletes an AI's request to any human player, so an agent in a human seat never gets it.
- **By default, it blocks deals, alliances, warnings, and praise.** Peace, embassies, friendship, wars, and first meetings go through.

### Our check on the game's code

Our DLL compares each function's bytes in memory with the ones it knows. Another mod's hook changes the first bytes of a function, so our DLL would take it for another build and hook nothing.

## Method

1. Search GitHub's code and repositories for `DllPrefix`, `GameCore_XP2`, and the names of the loaders.
2. In each mod's `.modinfo` and SQL, read the `LoadOrder` and the condition of the `UPDATE` on `GameCores`.
3. In Community Extension, search for the offsets in [ai-requests/](ai-requests/README.md) and [human-deals.md](human-deals.md).
4. In Civ6DllLoader, read `LoadDllDetour` in `DllLoaderRuntime/LoaderHooks.cpp`.
5. In civ6-block-ai-diplomacy, read `Detour_RequestSession` in `src/AIDiploBlock.cpp`.

## Results

| Mod | How it gets in | Our DLL beside it, as it is now |
| --- | --- | --- |
| Community Extension | The row | Doesn't load |
| Civ6AssetsLimitFix | The row | Doesn't load |
| c6se mods | The row | One of the two doesn't load |
| Civ6DllLoader, with a gameplay plugin | `winmm.dll` in the game's folder | Doesn't load |
| Civ6DllLoader, with no gameplay plugin | The same | Loads |

Date checked: the mods' source on 2026-12-23.
