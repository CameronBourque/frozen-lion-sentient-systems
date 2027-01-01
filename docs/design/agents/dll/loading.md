# DLL loading

How the game loads our DLLs, how the hooks go in and come out, and what happens when a DLL can't load. Part of [our DLLs](README.md).

## The way in

The mod's data names the diplomacy DLL in [the `GameCores` row](../../../findings/dll/loading.md#how-the-game-picks-the-dll). The SQL [saves the old row](../../../findings/dll/chaining.md#finding-the-old-row) first, so our DLL can load the DLL that another mod named there.

The game's DLL loads first, then the other mod's. Each export goes to the other mod's DLL when it has one, and to the game's otherwise.

The diplomacy hooks go in after `DllCreateGameContext` returns, because another mod may add its own inside that call.

### The local game DLL

The diplomacy DLL loads it from the mod's folder when [Lua asks for it](hooks.md#status), and has it add its hooks to the game's DLL. The answer goes back to Lua in the same call. A later call in the same game gets the same answer, also after a failure. In any other game, it isn't loaded.

The two DLLs hook no function in common, so a conflict on a function of the local game DLL leaves the diplomacy hooks on.

### Beside Civ6DllLoader

That loader stays in the game's folder after the mod that installed it is off. With no gameplay plugin on, it leaves the row alone, and our DLLs load as usual.

With one on, it [ignores the row](../../../findings/dll/loader-plugin.md#both-ways-in-one-mod), so our DLLs don't load. Agents' denouncements then [wait for the switch](../../core/mod/actions/denounce.md#when-it-goes-out), and a [local game](../slot-type/game-modes.md#local) can't run, while a hosted one can.

## Hook check

Each DLL has one list of the functions that its hooks replace or depend on. Each entry holds the function's place, its size, and a hash of its code.

- **It checks the whole list first.** It reads each function from the game's file, because another mod may have changed the code in memory. When one hash differs, the DLL hooks nothing, and the log gives the hash that it found.
- **The mod holds the version that the hashes match.** It is `KNOWN_VERSION` in `SentientSystemsAgents_LocalGameCheck.lua`, for the [check in the lobby](hooks.md#when-the-hooks-arent-on). Change it with the hashes.
- **All the hooks go in, or none.** When MinHook fails on one, the DLL takes out the others.
- **They come out when the DLL unloads,** all at once. The diplomacy DLL unloads the local game DLL before the game's. The game loads the DLL again for the next game. Another mod can [keep the game's DLL loaded](../../../findings/dll/chaining.md#beside-dedesync) in between, and a hook left there would call code that is gone.

## Failures

- **The game's DLL isn't where it should be.** Ours refuses to load, and the game [goes back to the main menu](../../../findings/dll/loading.md#when-the-dll-cant-work).
- **The game's DLL is there and doesn't load.** By then the game is already calling ours, so nothing can go back. A message says so, and the game closes.
- **Another mod's DLL can't be found or loaded.** Ours logs why, and plays on the game's own. It turns off the message box that Windows shows for a damaged DLL, because the box would hold the game until a click. That mod's DLL then does nothing in the game.
- **The local game DLL can't be found, or can't add its hooks.** The log says why, Lua gets false, and the diplomacy DLL works on. Only a local game with [a second human seat](hooks.md#when-the-hooks-arent-on) can't run.
- **The game's DLL lacks an export.** The game shouldn't call an export that an update dropped. If it does, the call returns 0.

## Log

Both DLLs add lines to `SentientSystemsDll.log`, in the game's `Logs` folder, when a DLL loads, when their hooks go in, and at each failure. The lines of the local game DLL's hooks come right after the line that says it loaded. If the file can't be opened, the game plays on with no log.

## Decisions

| Decision | Reason |
| --- | --- |
| The game loads the diplomacy DLL, which loads the local game DLL | The row names one DLL, so it names the one that always works. The local game DLL then needs no SQL or exports of its own |
| No plugin of ours for Civ6DllLoader | A plugin of ours alone would make the loader ignore the row, and [shut out DeDesync](../../../findings/dll/loader-plugin.md#a-plugin-shuts-out-the-row) or any other mod in it. Without one, a held denouncement and a hosted game still work |
| All the hooks come out at once, never one alone | MinHook 1.3.4 has [a bug](https://github.com/TsudaKageyu/minhook/commit/3fc9809) that can crash a thread inside a hook that is turned off alone |
| The hash is FNV-1a | It finds a changed function in a few lines of code. It can't stop a forgery, but no one gains from one here |
| Without another mod's DLL, the game plays on | The player may not need that mod's DLL, and a stop would name neither mod |
