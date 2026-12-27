# Plan the build steps

Choose how the **Agent** option is built, and rewrite the build steps for the chosen game mode. Part of [phase 4](README.md).

The build steps are written for agents in computer slots. The [chosen game mode](../../design/agents/slot-type.md#game-modes) puts them in human seats.

## Tasks

1. **Agent option.** In [slot-type.md](../../design/agents/slot-type.md), say how the **Agent** option is built and where it is set: the setup screen, a screen of the mod's own, or the bridge window. Say which mod holds it. If it isn't core, change the scope in the later steps' titles.

   Commit: `docs: choose how the Agent option is built`.
2. **Build steps.** The [step table](README.md#steps) has the steps for human seats up to the [fog of war check](fog-of-war-check.md). Rewrite the steps after them for human seats.

   The cover card is now only for games with several people, so change its step and the check in the [gate](gate.md).

   Add a step that starts [**Local**](../../design/agents/slot-type.md#local) as a local game when the [hosted game](hosted-game.md) can't start.

   For the local game, add a step for what [deals-and-wars.md](../../design/agents/deals-and-wars.md#in-a-local-game) asks of the agent players mod there. In it, first test a peace offer through the hook, and a click on the notification of an agent's deal.

   The local game needs the DLL, so add a step that builds it into the agent players mod, and one for each hook. Say where its code lives, and how CI builds and checks it.

   Plan the DLL for both ways in: [through the row](../../findings/dll/chaining.md), and as [a plugin of Civ6DllLoader](../../findings/dll/loader-plugin.md). Say what the agent players mod tells you in each case where [our hooks aren't on](../../findings/dll/status.md).

   Give each step at most two tasks where the work allows it. Commit: `docs: plan the build steps for the chosen game mode`.

## Done when

The step table and the build step files match the chosen game mode.

## Record

- [design/agents/slot-type.md](../../design/agents/slot-type.md): how the **Agent** option is built.
- [design/core/mod/lines.md](../../design/core/mod/lines.md): how the core mod decides which players are agent players.
- [design/architecture.md](../../design/architecture.md#core-boundary): what core holds, the player list, and held requests.
