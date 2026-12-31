# Diplomacy DLL

A small DLL that lets an agent denounce any player during your turn, with no switch. Part of [phase 4](README.md).

The game drops an agent's denouncement of an AI or another agent, because of [one check in its DLL](../../findings/actions/diplomacy/denouncements.md#why-the-game-drops-it). Without this DLL, [the denounce tool](../../design/core/mod/actions/denounce.md#when-it-goes-out) holds those until the agent's switch.

Keep it apart from [the local game's DLL](../../design/agents/dll.md), with its own build, hooks, and status, so that each one works without the other. It holds only diplomacy actions that need it: denouncements now, and any that [phase 6](../phase-6/README.md) finds.

## Tasks

1. **The build.** Build the DLL beside the local game's, as a second target in `packages/agents/dll/CMakeLists.txt` with the same shared code, tests, and CI job. Add MinHook's source at a pinned version, and ship its license in the mod's folder. Commit: `feat(agents): build a diplomacy DLL`.
2. **The hook.** Let the send function pass its check for an agent's action that Lua sends on your PC. Compare a hash of the function's bytes in the game's file first, and hook nothing when it differs. Commit: `feat(agents): send an agent's denouncement at once`.
3. **The status.** Let Lua read whether the hook is on, apart from [the local game's status](../../findings/dll/status.md). When it's off, such as after a game update, the tool holds the denouncement as before. Commit: `feat(agents): hold a denouncement when the diplomacy DLL is off`.
4. **Both DLLs in one game.** The `GameCores` row names one DLL, and both load in every game. Test them together in a hosted game and a local one, as [chaining.md](../../findings/dll/chaining.md) does with another mod's DLL, and as [plugins](../../findings/dll/loader-plugin.md) of Civ6DllLoader. Commit: `docs: test both DLLs in one game`.

## Done when

In a hosted game, during your turn, an agent denounces an AI and another agent. Each denouncement is on within a second, with 25 grievances, no leader screen, and no switch.

With the DLL off, the same tool holds the denouncement until the agent's switch. With the local game's DLL on too, both do their work.

## Record

- [findings/actions/diplomacy/denouncements.md](../../findings/actions/diplomacy/denouncements.md): the hook's results.
- [design/agents/dll.md](../../design/agents/dll.md): what each DLL is for, and why there are two.
- [design/agents/deals-and-wars.md](../../design/agents/deals-and-wars.md#what-agents-send): when a denouncement goes out.
