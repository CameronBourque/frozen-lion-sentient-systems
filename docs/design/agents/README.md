# Agent players mod

This mod turns a player slot into an agent. It depends on the core mod, declares that dependency in its `.modinfo` file, and its agents read the game and act only through the [core API](../architecture/README.md#core-boundary).

| File | Covers |
| --- | --- |
| [slot-type/](slot-type/README.md) | The **Agent** option, the lobby that sets it, and how the players pick the game mode |
| [turn-loop/](turn-loop/README.md) | The turn loop, its tools, failure handling, stopping, and decision records |
| [game-load.md](game-load.md) | How a game load cancels an agent's turn, and the wait while the game doesn't answer |
| [prompt.md](prompt.md) | How the bridge builds an agent's prompt from sections |
| [cover-and-spectator.md](cover-and-spectator.md) | The cover card during agent turns, spectator mode, and the map reveal |
| [deals-and-wars.md](deals-and-wars.md) | When deals, wars, and peace go out between you and agents, how each side answers, and what happens to an AI's request to an agent |
| [dll/](dll/README.md) | The diplomacy DLL for every game and the DLL for local games: what each does, when it acts, and what you read when it can't |
| [narration-and-messaging.md](narration-and-messaging.md) | The narrator panel, `reason` fields, and messages between players |
| [sweat-level.md](sweat-level.md) | How hard each agent pushes toward victory, and how it differs from the difficulty |

What makes up an agent at runtime is in [knowledge-files.md](../knowledge-files.md#file-layout).

Code: [packages/agents/](../../../packages/agents/README.md).
