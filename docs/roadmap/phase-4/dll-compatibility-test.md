# DLL compatibility test

Test whether our DLL can work beside other mods that load a DLL. Part of [phase 4](README.md).

It uses the DLL in `tmp/dll-loader/`, with the hooks of [human-deals.md](../../findings/dll/human-deals.md#method). Write any code added to it ourselves, as [architecture.md](../../design/architecture.md#decisions) says. What each mod does is in [other-mods.md](../../findings/dll/other-mods.md).

## Tasks

1. **A hook that is already there.** Check the game's build from the real DLL's file on disk, not from its code in memory.

   To test, have a second DLL hook two of the same functions first. Check that both DLLs' hooks run, and that a file with one changed byte still hooks nothing. Commit: `docs: test our hooks on top of another mod's`.
2. **The DLL that was in the row.** Save the old row in the SQL, then change the row whatever it holds. Load the DLL that it named from ours, and pass the exports on to it. Add our hooks after that DLL has added its own, because [a hook on top of ours can stop the round](../../findings/dll/other-mods.md#hooks-on-the-same-functions).

   Find how our DLL can read the old row while [the database is locked](../../findings/dll/other-mods.md#gcml-the-gamecore-mod-loader). Test it first with a test mod that always changes the row, then with DeDesync. Community Extension [is broken on this build](../../findings/dll/other-mods.md#mods-that-change-the-row).

   Play three rounds, save, and load. Check that an AI's request to an agent becomes a notification, and that DeDesync's changes are in the game's code. Commit: `docs: test our DLL beside DeDesync`.
3. **A plugin of Civ6DllLoader.** Build the same hooks as a plugin. Write the declarations it needs ourselves, because the loader has no license.

   Check that our hook on the game mode still knows its callers under the loader, because it reads the return address.

   Run it with Civ6 Performance (Full), which includes the loader and a gameplay plugin, and play three rounds. Then turn the loader's plugins off, and check that our DLL loads through the row and hooks each function once.

   The loader adds `winmm.dll` and a `Civ6DllLoader` folder to the game's folder. Delete both after the test. Commit: `docs: test our DLL as a Civ6DllLoader plugin`.
4. **When it can't load.** Read in `SentientSystemsCore_UI` whether our hooks are on, and which mod's DLL took the place of ours. Commit: `docs: test how the core mod sees that the DLL is missing`.

Before you download a mod or the loader, ask the person whose game it is. If task 2 finds no way to read the old row, record that, and go on with task 3.

## Done when

The findings say whether our hooks work beside DeDesync and beside a Civ6DllLoader plugin, and how the core mod can tell that they don't.

## Record

- [chaining.md](../../findings/dll/chaining.md): how our DLL loads another mod's.
- [loader-plugin.md](../../findings/dll/loader-plugin.md): our hooks as a plugin.
- [other-mods.md](../../findings/dll/other-mods.md): the results, and which mods can't work with ours.
- [status.md](../../findings/dll/status.md): how the core mod sees whether our hooks are on.
- [risks.md](../../risks.md): the DLL risk.
