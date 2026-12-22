# Plan the build steps

Choose how the **Agent** option is built, and rewrite the build steps for the chosen game mode. Part of [phase 4](README.md).

The build steps are written for agents in computer slots. The game mode comes from [choose-game-mode.md](choose-game-mode.md).

## Tasks

1. **Agent option.** In [slot-type.md](../../design/agents/slot-type.md), say how the **Agent** option is built and where it is set: the setup screen, a screen of the mod's own, or the bridge window. Say which mod holds it. If it isn't core, change the scope in the later steps' titles.

   Commit: `docs: choose how the Agent option is built`.
2. **Build steps.** If agents play human seats, rewrite the build steps in the [step table](README.md#steps): drop the native AI held back, and the cover card if [your screen](your-screen-in-human-seats.md) stays yours.

   Add a step for the lobby and one for the agents' turn end. Give each step at most two tasks where the work allows it. Commit: `docs: plan the build steps for the chosen game mode`.

## Done when

The step table and the build step files match the chosen game mode.

## Record

- [design/agents/slot-type.md](../../design/agents/slot-type.md): how the **Agent** option is built.
- [design/core/mod/lines.md](../../design/core/mod/lines.md): how the core mod decides which players are agent players.
