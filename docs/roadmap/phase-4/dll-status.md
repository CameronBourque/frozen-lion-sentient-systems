# DLL switch and plugin

Turn the hooks on only where they are needed, read whether they are on, and run them under Civ6DllLoader. Part of [phase 4](README.md).

## Tasks

1. **Switch and status.** Add the hook on `HasPendingDeal` last, with one pair of numbers for the status and one that turns the hooks on. Turn them on in a local game with agents, before the first turn event. Commit: `feat(agents): turn the DLL's hooks on from Lua`.
2. **Plugin.** Build the same hooks as [a plugin](../../findings/dll/loader-plugin.md#the-plugin), and add it to the mod. Commit: `feat(agents): run the hooks under Civ6DllLoader`.

## Done when

The status reads true in a local game with agents, through the row and through the plugin. In an ordinary game and in a hosted one, every hook passes its calls through.

## Record

- [findings/dll/status.md](../../findings/dll/status.md): the switch.
- [design/agents/dll.md](../../design/agents/dll.md#when-it-acts): the switch as built.
