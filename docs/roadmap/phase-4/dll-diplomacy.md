# Diplomacy DLL

Let an agent denounce any player during your turn, with no switch, through hooks in the DLL that the game already loads. Part of [phase 4](README.md).

The game drops an agent's denouncement of an AI or another agent, because of [one check in its DLL](../../findings/actions/diplomacy/denouncements.md#why-the-game-drops-it). Without these hooks, [the denounce tool](../../design/core/mod/actions/denounce.md#when-it-goes-out) holds those until the agent's switch.

This DLL works in every game. The hooks of a local game go in [a second, optional DLL](../../design/agents/dll/hooks.md#local-game-dll), which the [next step](dll-ai-requests.md) builds.

## Tasks

1. **The plan.** Say what each DLL is for, how they load, and why there are two. Commit: `docs: plan the diplomacy DLL as the one that always loads`.
2. **MinHook.** Add its source at the version that [hook.md](../../findings/dll/ai-requests/hook.md#method) names, build it into the DLL with both compilers, and ship its license in the mod's folder. Rename the CMake target `local_game` to `diplomacy`. Commit: `chore(agents): add MinHook to the DLL`.
3. **The check before a hook.** Compare a hash of each function's bytes in the game's file, and hook nothing when one differs. Add the hooks after `DllCreateGameContext` returns, and remove them when the DLL unloads.

   Test a matching hash and a wrong one with the stand-in for the game's DLL. Commit: `feat(agents): check the game's code before hooking it`.
4. **The denouncement.** Hook [the send function](../../findings/actions/diplomacy/denouncements.md#the-send-function) to note that Lua sends a denouncement, and the check on `GAME_MODE` to pass only then. Answer the status with an action type that doesn't exist.

   Core's denounce action holds the request only when the status is off. Commit: `feat: send an agent's denouncement at once`.
5. **No plugin.** Say why our hooks don't run under Civ6DllLoader: [a plugin of ours would shut out](../../findings/dll/loader-plugin.md#a-plugin-shuts-out-the-row) the mods in the `GameCores` row. Commit: `docs: leave our hooks out of Civ6DllLoader`.
6. **The test.** Denounce from an agent in a hosted game with the hooks on, with one wrong hash, beside DeDesync, and beside Civ6 Performance (Full), whose plugins keep our DLL out. Do it once in a local game too. Commit: `docs: test denouncements through the DLL`.

## Done when

In a hosted game, during your turn, an agent denounces an AI and another agent. Each denouncement is on within a second, with 25 grievances, no leader screen, and no switch. It works the same beside DeDesync.

With the hooks off, or beside another mod's plugin for Civ6DllLoader, the same tool holds the denouncement until the agent's switch.

## Record

- [findings/actions/diplomacy/denouncements.md](../../findings/actions/diplomacy/denouncements.md): the hooks' results.
- [design/agents/dll/](../../design/agents/dll/README.md): the hooks and the status as built.
- [design/core/mod/actions/denounce.md](../../design/core/mod/actions/denounce.md#when-it-goes-out), [design/agents/deals-and-wars.md](../../design/agents/deals-and-wars.md#denouncements), and [design/architecture/held-requests.md](../../design/architecture/held-requests.md): when a denouncement goes out.
