# DLL switch and plugin

Turn the hooks of the local game DLL on only where they are needed, read whether they are on, and run them under Civ6DllLoader. Part of [phase 4](README.md).

## Tasks

1. **Switch and status.** Add the hook on `HasPendingDeal` last, with one pair of numbers for the status and one that turns the hooks on. Turn them on in a local game with agents, before the first turn event. Commit: `feat(agents): turn the local game hooks on from Lua`.
2. **Plugin.** Build the same hooks as [a plugin](../../findings/dll/loader-plugin.md#the-plugin) of their own, beside the diplomacy one. Commit: `feat(agents): run the local game hooks under Civ6DllLoader`.
3. **Both DLLs.** Play a hosted game and a local one with both, through the row and as plugins. Then add a plugin that hooks `0x187660` first, as [status.md](../../findings/dll/status.md#method) does, and check that only the local game hooks go off. Commit: `docs: test both DLLs in one game`.

## Done when

The status reads true in a local game with agents, through the row and through the plugin. In an ordinary game and in a hosted one, every local game hook passes its calls through.

An agent's denouncement goes out at once in each of these games, and also when a conflict keeps the local game hooks out.

## Record

- [findings/dll/status.md](../../findings/dll/status.md): the switch, and both DLLs in one game.
- [design/agents/dll/hooks.md](../../design/agents/dll/hooks.md#when-they-act): the switch as built.
