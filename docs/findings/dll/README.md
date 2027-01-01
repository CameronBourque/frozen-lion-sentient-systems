# DLL

A DLL of our own that loads with the game's gameplay DLL, and what its hooks can do. See the [findings index](../README.md).

The hooks for AI requests and for deals between human players are in no DLL of ours now, because [Lua does their job](../tuner/local-game-mode.md). Their last source is in the repo at [commit `d66b468`](https://github.com/CameronBourque/frozen-lion-sentient-systems/tree/d66b4684/packages/agents/dll).

| File | Topic |
| --- | --- |
| [loading.md](loading.md) | How a mod gets the game to load its own DLL in place of the gameplay DLL, and how that DLL passes every call to the real one |
| [ai-requests/](ai-requests/README.md) | What a hook in the DLL does with an AI's request to an agent, and what happens to a request that waits |
| [other-mods.md](other-mods.md) | Which other mods load a DLL, how each one takes the gameplay DLL's place, and what that does to ours |
| [chaining.md](chaining.md) | How our DLL finds the DLL that another mod named in the row, and loads it so that both mods work |
| [loader-plugin.md](loader-plugin.md) | Our hooks as a plugin of Civ6DllLoader, beside another mod's plugin, and why a plugin shuts out the mods in the row |
| [status.md](status.md) | How the core mod reads from Lua that our hooks are on, or which mod's DLL took our place |
| [human-deals.md](human-deals.md) | Why a deal between two human players stays with its sender in a local game, and a hook that delivers it |
