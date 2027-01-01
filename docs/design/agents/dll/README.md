# Our DLLs

The two DLLs of the agent players mod: the diplomacy DLL, which works in every game, and the local game DLL, which [no game loads now](hooks.md#local-game-dll). Every game plays without them. How each hook was found is in the [DLL findings](../../../findings/dll/README.md).

The diplomacy DLL sends an agent's denouncements at once. The local game DLL loads when Lua asks, lets a round go on after an AI's request to an agent, keeps the requests that the game would lose, and delivers the deals between human seats. The [roadmap](../../../roadmap/phase-4/README.md#steps) has the steps.

| File | Covers |
| --- | --- |
| [hooks.md](hooks.md) | What the hooks of each DLL do, when they act, and their status |
| [loading.md](loading.md) | How the game loads the DLLs, the check before a hook, failures, and the log |
| [build.md](build.md) | The source, what the build writes, and the compilers |

Code: [packages/agents/dll/](../../../../packages/agents/README.md#build-the-dll).
