# Phase 4: DLL steps

The done steps of [phase 4](../README.md) that test a DLL of our own, for what Lua can't fix.

## DLL loader test

Pull request: docs: test a DLL loader of our own.

It found that a mod can make the game load a DLL of our own in place of its gameplay DLL, and that the DLL can hook the game's functions.

- **Loading.** The DLL passes every call to the game's real one. The game played, saved, and loaded on it, and nothing goes in the game's folder.
- **One hook.** A hook logged each diplomacy request an AI made, and all 17 matched the game's own log.
- **Why a request stops a local game's round.** The game's code sends a notification and closes the session only when a check on its configuration is true. In a local game, it leaves the session open.
- **Failures.** With one byte that doesn't match, the DLL hooks nothing and the game plays on. When another mod changes the DLL's name first, ours doesn't load, and the core mod can read which mod took its place.

Where the results live:

- How the DLL loads, and when it doesn't, is in [findings/dll/loading.md](../../../findings/dll/loading.md).
- The hook and the game's request functions are in [findings/dll/ai-requests/hook.md](../../../findings/dll/ai-requests/hook.md).
