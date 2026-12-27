# Plan the build steps

Choose how the **Agent** option is built, and rewrite the build steps for the chosen game mode. Part of [phase 4](README.md).

The build steps are written for agents in computer slots. The [chosen game mode](../../design/agents/slot-type.md#game-modes) puts them in human seats.

## Tasks

1. **Agent option.** In [slot-type.md](../../design/agents/slot-type.md), say how the **Agent** option is built and where it is set: the setup screen, a screen of the mod's own, or the bridge window. Say which mod holds it. If it isn't core, change the scope in the later steps' titles.

   Commit: `docs: choose how the Agent option is built`.
2. **Build steps.** Rewrite the build steps in the [step table](README.md#steps) for human seats, first for a hosted game and then for a local one. Commit: `docs: plan the build steps for the chosen game mode`.

## Done when

The step table and the build step files match the chosen game mode.

## Record

- [design/agents/slot-type.md](../../design/agents/slot-type.md): how the **Agent** option is built.
- [design/core/mod/lines.md](../../design/core/mod/lines.md): how the core mod decides which players are agent players.
- [design/agents/dll.md](../../design/agents/dll.md): where the DLL's code lives, when it acts, and what you read when it can't.
- [design/architecture.md](../../design/architecture.md#core-boundary): what core holds, the player list, and held requests.
