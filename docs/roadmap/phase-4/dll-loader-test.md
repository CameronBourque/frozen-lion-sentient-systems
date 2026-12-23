# DLL loader test

Test whether a DLL of our own can load with the game's gameplay DLL and hook one of its functions. Part of [phase 4](README.md).

The game reads the name of its gameplay DLL from `DllPrefix` in the `GameCores` table of its configuration database. For Gathering Storm it is `GameCore_XP2`, set in `DLC/Expansion2/Config/Expansion2_Config.xml`. A mod can change the row.

Write all of the DLL's code ourselves, as [architecture.md](../../design/architecture.md#decisions) says. Keep the test DLL in `tmp/`, and don't delete it, because the [request hook test](request-hook-test.md) uses it.

## Tasks

1. **Loading.** Add [loading.md](../../findings/dll/loading.md) with this step's questions and a method, and list its folder in the findings index. Build a DLL that loads the real `GameCore_XP2_FinalRelease.dll`, passes every export to it, and writes one line to a log file.

   In a test copy of the core mod, point `DllPrefix` at it. Start a game, play five turns, save, exit to the main menu, and load the save. Commit: `docs: test a DLL of our own beside the gameplay DLL`.
2. **One hook.** Find the function that logs "Requesting session between two AIs!" by its string in the real DLL. Check its bytes against the ones you found, hook it, and log the sender, the receiver, and the statement's type for each call.

   Put the DLL in a test copy of the core mod, so that [saves made with the core mod](../../findings/dll/loading.md#how-the-game-picks-the-dll) load it. Record the results in [ai-requests.md](../../findings/dll/ai-requests.md).

   Compare the lines with `DiplomacyManager.csv` over three rounds. Commit: `docs: test a hook on diplomacy requests`.
3. **Failures.** Change one expected byte, and check that the DLL hooks nothing and the game plays on. Enable another mod that changes `DllPrefix`, and record which DLL loads and how the core mod can tell. Commit: `docs: test the DLL when it can't hook`.

## Done when

The finding says whether the DLL loads, reloads, and hooks a function with no crash, and what happens when the bytes don't match or another mod takes the DLL's place.

## Record

- [findings/dll/loading.md](../../findings/dll/loading.md): the method and results.
- [findings/dll/ai-requests.md](../../findings/dll/ai-requests.md): the hook on diplomacy requests.
- [risks.md](../../risks.md): the DLL risk.
